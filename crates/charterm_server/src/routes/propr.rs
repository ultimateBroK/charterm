use crate::db::signal_repo::{
    get_tracked_signal_by_id, link_execution_for_account, LinkExecutionInput,
};
use crate::http::guard::{
    api_error, encode_uri_component, forbidden_response, verify_lan_access_req, OptionalPeerIp,
};
use crate::market::signal_lifecycle::TrackedSignalView;
use crate::routes::desk_signals::normalize_trade_side;
use crate::propr::order_builder::{
    build_propr_order_batch, build_propr_position_tp_sl_batch, ProprConditionalLegInput,
};
use crate::propr::safety::{
    append_audit_log, canonical_order_request_hash, compute_order_risk_pct,
    evaluate_pre_trade_safety, list_recent_audit_logs, load_safety_config,
    normalize_idempotency_key, order_stop_price, reconcile_order_fill, release_idempotency_key,
    reserve_idempotency_key, resolve_account_risk_for_order, save_safety_config,
    store_idempotency_key, validate_safety_config, AuditLogEntry, IdempotencyReservation,
    SafetyCheckInput, SafetyConfig, SafetyVerdict, IDEMPOTENCY_TTL_MS,
};
use crate::propr::symbol_map::resolve_propr_asset;
use crate::propr::{account::to_f64, break_even};
use crate::propr::{
    fetch_propr_asset_trading_meta, fetch_propr_live_mark, fetch_propr_live_spread_bps,
    fetch_propr_snapshot, get_propr_config_status, load_propr_credentials, propr_request,
    resolve_propr_environment, resolve_propr_urls, save_propr_credentials,
    unconfigured_propr_snapshot, ProprApiError, ProprCredentials,
};
use crate::state::AppState;
use axum::body::Bytes;
use axum::extract::{Query, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::Json;
use futures_util::{stream, StreamExt};
use serde::Deserialize;
use serde_json::{json, Value};
use std::convert::Infallible;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::broadcast::error::RecvError;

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
    pub position_side: Option<String>,
    pub position_id: Option<String>,
    pub conditional_legs: Option<Vec<ProprConditionalLegInput>>,
    pub idempotency_key: Option<String>,
    #[serde(alias = "signal_id")]
    pub signal_id: Option<String>,
}

fn extract_filled_venue_order_id(venue_response: &Value) -> Option<String> {
    let orders_slice: Vec<&Value> = if let Some(arr) = venue_response.get("data").and_then(|v| v.as_array()) {
        arr.iter().collect()
    } else if let Some(arr) = venue_response.as_array() {
        arr.iter().collect()
    } else if venue_response.is_object() {
        vec![venue_response]
    } else {
        Vec::new()
    };
    let read_id = |ord: &Value| -> Option<String> {
        ["orderId", "id", "intentId"].iter().find_map(|k| {
            ord.get(*k)
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(str::to_string)
        })
    };
    let is_filled_entry = |ord: &Value| -> bool {
        if ord.get("reduceOnly").and_then(|v| v.as_bool()) == Some(true) {
            return false;
        }
        let st = ord.get("status").and_then(|v| v.as_str()).unwrap_or("").to_ascii_lowercase();
        let qty = ord
            .get("filledQuantity")
            .or_else(|| ord.get("filledQty"))
            .or_else(|| ord.get("executedQty"))
            .or_else(|| ord.get("filled"))
            .and_then(|v| v.as_f64().or_else(|| v.as_str().and_then(|s| s.trim().parse().ok())))
            .unwrap_or(0.0);
        matches!(st.as_str(), "filled" | "partially_filled") || qty > 0.0
    };
    orders_slice
        .iter()
        .find(|o| is_filled_entry(o))
        .and_then(|o| read_id(o))
}

fn validate_and_link_propr_fill(
    main_db: &crate::db::main_db::MainDb,
    signal_id: &str,
    account_id: &str,
    order_symbol: &str,
    order_side: &str,
    input: &LinkExecutionInput,
) -> Result<TrackedSignalView, String> {
    let Some(target) = get_tracked_signal_by_id(main_db, signal_id)? else {
        return Err("Signal not found".to_string());
    };
    let sig_asset = resolve_propr_asset(&target.symbol).asset;
    let ord_asset = resolve_propr_asset(order_symbol).asset;
    if !sig_asset.eq_ignore_ascii_case(&ord_asset) {
        return Err(format!(
            "Order symbol '{order_symbol}' ({ord_asset}) does not match signal symbol '{}' ({sig_asset})",
            target.symbol
        ));
    }
    let sig_side = normalize_trade_side(&target.stance);
    let ord_side = normalize_trade_side(order_side);
    if sig_side.is_none() || sig_side != ord_side {
        return Err(format!(
            "Order side '{order_side}' does not match signal stance '{}'",
            target.stance
        ));
    }
    link_execution_for_account(main_db, signal_id, input, Some(account_id))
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
    pub auto_break_even: Option<break_even::Basis>,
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

fn ok_json(mut val: Value) -> Response {
    if let Some(obj) = val.as_object_mut() {
        obj.insert("ok".into(), json!(true));
    }
    Json(val).into_response()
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
        return Json(unconfigured_propr_snapshot()).into_response();
    };
    let force = matches!(q.force.as_deref(), Some("1") | Some("true"));
    match fetch_propr_snapshot(
        &state,
        &creds,
        q.account_id.as_deref().filter(|s| !s.trim().is_empty()),
        force,
    )
    .await
    {
        Ok(snap) => ok_json(snap),
        Err(err) => {
            let status = if matches!(err.status, 401 | 403) {
                StatusCode::from_u16(err.status).unwrap_or(StatusCode::UNAUTHORIZED)
            } else {
                StatusCode::BAD_GATEWAY
            };
            let code = if err.is_unauthorized() {
                "PROPR_UNAUTHORIZED"
            } else {
                "PROPR_UPSTREAM"
            };
            api_error(
                status,
                code,
                &format!("Propr API error ({}): {}", err.status, err.message),
            )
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
    let val = serde_json::to_value(get_propr_config_status(&state)).unwrap_or_else(|_| json!({}));
    ok_json(val)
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
    let (def_base, ws_url) = resolve_propr_urls(
        &env,
        state.propr_api_base_override.as_deref(),
        state.propr_ws_url_override.as_deref(),
    );
    let creds = ProprCredentials {
        api_key: api_key.clone(),
        builder_code: body
            .builder_code
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty()),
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
            ok_json(val)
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
        return api_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "accountId and symbol required",
        );
    }
    let preset = resolve_propr_asset(&q.symbol);
    let (mark_price, trading_meta) = tokio::join!(
        fetch_propr_live_mark(&state, &q.symbol),
        fetch_propr_asset_trading_meta(&state, &preset.asset),
    );
    let (creds_opt, _) = load_propr_credentials(&state);
    let Some(creds) = creds_opt else {
        return ok_json(json!({
            "configured": false,
            "asset": preset.asset,
            "config": null,
            "markPrice": mark_price,
            "tradingMeta": trading_meta
        }));
    };
    let path = format!(
        "/accounts/{}/margin-config/{}",
        encode_uri_component(q.account_id.trim()),
        encode_uri_component(&preset.asset),
    );
    match propr_request(&state, "GET", &path, &creds, None).await {
        Ok(cfg) => ok_json(json!({
            "configured": true,
            "asset": preset.asset,
            "config": cfg,
            "markPrice": mark_price,
            "tradingMeta": trading_meta
        })),
        Err(err) => ok_json(json!({
            "configured": true,
            "asset": preset.asset,
            "config": null,
            "markPrice": mark_price,
            "tradingMeta": trading_meta,
            "warning": err.message
        })),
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
        return api_error(
            StatusCode::BAD_REQUEST,
            "INVALID_BODY",
            "Invalid JSON margin payload",
        );
    };
    if body.account_id.trim().is_empty()
        || body.symbol.trim().is_empty()
        || !matches!(body.margin_mode.as_str(), "cross" | "isolated")
        || !(1..=100).contains(&body.leverage)
    {
        return api_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Invalid marginMode/leverage",
        );
    }
    let (creds_opt, _) = load_propr_credentials(&state);
    let Some(creds) = creds_opt else {
        return api_error(
            StatusCode::BAD_REQUEST,
            "PROPR_NOT_CONFIGURED",
            "Propr API Key chưa được cấu hình.",
        );
    };
    let preset = resolve_propr_asset(&body.symbol);
    let enc_acc = encode_uri_component(body.account_id.trim());
    let config_id = match body
        .config_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        Some(id) => id.to_string(),
        None => {
            let get_path = format!(
                "/accounts/{enc_acc}/margin-config/{}",
                encode_uri_component(&preset.asset),
            );
            match propr_request(&state, "GET", &get_path, &creds, None).await {
                Ok(cur) => cur["configId"].as_str().unwrap_or("default").to_string(),
                Err(err) => {
                    return map_propr_err(
                        err,
                        "PROPR_MARGIN_UPDATE_FAILED",
                        "Propr margin update failed",
                    );
                }
            }
        }
    };
    let put_path = format!(
        "/accounts/{enc_acc}/margin-config/{}",
        encode_uri_component(&config_id),
    );
    let payload = json!({
        "exchange": "hyperliquid",
        "asset": preset.asset,
        "marginMode": body.margin_mode,
        "leverage": body.leverage,
    });
    match propr_request(&state, "PUT", &put_path, &creds, Some(&payload)).await {
        Ok(updated) => {
            *state.propr_cache.lock() = None;
            ok_json(json!({ "config": updated }))
        }
        Err(err) => map_propr_err(
            err,
            "PROPR_MARGIN_UPDATE_FAILED",
            "Propr margin update failed",
        ),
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
        return api_error(
            StatusCode::BAD_REQUEST,
            "INVALID_BODY",
            "Invalid JSON order payload",
        );
    };
    if !matches!(body.order_kind.as_str(), "market" | "limit" | "chase")
        || !matches!(body.side.as_str(), "buy" | "sell")
        || !body.quantity.is_finite()
        || body.quantity <= 0.0
    {
        return api_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Invalid order parameters",
        );
    }

    let header_idem = headers
        .get("idempotency-key")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let idem_key = match normalize_idempotency_key(header_idem.or(body.idempotency_key.as_deref())) {
        Ok(k) => k,
        Err(msg) => return api_error(StatusCode::BAD_REQUEST, "VALIDATION_ERROR", &msg),
    };
    let reduce_only = body.reduce_only.unwrap_or(false);
    let close_position = body.close_position.unwrap_or(false);
    if close_position && !reduce_only {
        return api_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "closePosition requires reduceOnly=true",
        );
    }
    let now_ms = chrono::Utc::now().timestamp_millis();
    let request_hash = canonical_order_request_hash(
        &body.account_id,
        &body.symbol,
        &body.order_kind,
        &body.side,
        body.quantity,
        body.limit_price,
        body.time_in_force.as_deref(),
        reduce_only,
        close_position,
        body.position_side.as_deref(),
        body.position_id.as_deref(),
        body.conditional_legs.as_deref().unwrap_or(&[]),
    );
    let requested_price = body.limit_price.or(body.mark_price);

    let mut reserved_idem = false;
    if let Some(ref key) = idem_key {
        match reserve_idempotency_key(&state.main_db, key, &request_hash, now_ms, IDEMPOTENCY_TTL_MS)
        {
            Ok(IdempotencyReservation::Reserved) => {
                reserved_idem = true;
            }
            Ok(IdempotencyReservation::Replay {
                status_code,
                mut response_json,
            }) => {
                if let Some(obj) = response_json.as_object_mut() {
                    obj.insert("replayed".into(), json!(true));
                }
                let code = StatusCode::from_u16(status_code).unwrap_or(StatusCode::OK);
                return (code, Json(response_json)).into_response();
            }
            Ok(IdempotencyReservation::InProgress) => {
                let reason = "Order with this idempotency key is already in progress";
                if let Err(e) = append_audit_log(
                    &state.main_db,
                    &AuditLogEntry {
                        idempotency_key: Some(key),
                        venue: "propr",
                        account_id: body.account_id.trim(),
                        symbol: body.symbol.trim(),
                        side: &body.side,
                        order_kind: &body.order_kind,
                        quantity: body.quantity,
                        requested_price,
                        filled_price: None,
                        filled_qty: Some(0.0),
                        status: "idempotency_in_progress",
                        rail_blocked_reason: Some(reason),
                        response_json: None,
                        created_at_ms: now_ms,
                    },
                ) {
                    eprintln!("[propr::safety] append_audit_log failed (in_progress): {e}");
                }
                return api_error(StatusCode::CONFLICT, "IDEMPOTENCY_IN_PROGRESS", reason);
            }
            Ok(IdempotencyReservation::Conflict { .. }) => {
                let reason = "Idempotency key reused with a different order payload";
                if let Err(e) = append_audit_log(
                    &state.main_db,
                    &AuditLogEntry {
                        idempotency_key: Some(key),
                        venue: "propr",
                        account_id: body.account_id.trim(),
                        symbol: body.symbol.trim(),
                        side: &body.side,
                        order_kind: &body.order_kind,
                        quantity: body.quantity,
                        requested_price,
                        filled_price: None,
                        filled_qty: Some(0.0),
                        status: "idempotency_conflict",
                        rail_blocked_reason: Some(reason),
                        response_json: None,
                        created_at_ms: now_ms,
                    },
                ) {
                    eprintln!("[propr::safety] append_audit_log failed (conflict): {e}");
                }
                return api_error(StatusCode::CONFLICT, "IDEMPOTENCY_CONFLICT", reason);
            }
            Err(err) => {
                eprintln!("[propr::safety] reserve_idempotency_key failed closed: {err}");
                return api_error(
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "IDEMPOTENCY_STORE_ERROR",
                    &err,
                );
            }
        }
    }

    let (safety_cfg, _env_override) = load_safety_config(&state.main_db);
    let freshness = state.feed_hub.get_feed_freshness(&body.symbol, now_ms);
    let preset = resolve_propr_asset(&body.symbol);
    let quote_keys = [preset.asset.as_str(), preset.base.as_str(), body.symbol.as_str()];
    let mut reference_price = state
        .propr_ws
        .get_fresh_mark(&quote_keys, now_ms, safety_cfg.max_quote_age_ms)
        .or_else(|| {
            state
                .feed_hub
                .active_candle_close(&body.symbol, "m1")
                .map(|(_, c)| c)
                .filter(|p| p.is_finite() && *p > 0.0)
        });
    let mut spread_bps = state
        .propr_ws
        .get_fresh_spread_bps(&quote_keys, now_ms, safety_cfg.max_quote_age_ms);
    if spread_bps.is_none() && !reduce_only && !close_position {
        if let Some((live_bps, live_mid)) =
            fetch_propr_live_spread_bps(&state, &body.symbol, safety_cfg.max_quote_age_ms).await
        {
            spread_bps = Some(live_bps);
            if reference_price.is_none() {
                reference_price = Some(live_mid);
            }
        }
    }
    let account_risk = resolve_account_risk_for_order(&state, &body.account_id);
    let stop_loss_price = order_stop_price(
        body.quantity,
        &body.side,
        requested_price.or(reference_price),
        body.conditional_legs.as_deref().unwrap_or_default(),
    );
    let order_risk_pct = compute_order_risk_pct(
        body.quantity,
        requested_price.or(reference_price),
        stop_loss_price,
        account_risk.equity,
    )
    .or_else(|| {
        // Allow manual market orders submitted without an attached SL leg once account
        // equity is loaded; open_risk_pct, daily_loss_used_pct, spread, and quote freshness
        // checks still apply.
        (body.order_kind == "market" && stop_loss_price.is_none() && account_risk.equity.is_some())
            .then_some(0.0)
    });
    let verdict = evaluate_pre_trade_safety(
        &safety_cfg,
        &SafetyCheckInput {
            reduce_only,
            close_position,
            quote_status: freshness.status,
            quote_age_ms: freshness.age_ms,
            reference_price,
            requested_price,
            spread_bps,
            open_risk_pct: account_risk.open_risk_pct,
            daily_loss_used_pct: account_risk.daily_loss_used_pct,
            order_risk_pct,
        },
    );
    if let SafetyVerdict::Block {
        code,
        status,
        reason,
    } = verdict
    {
        if reserved_idem {
            if let Some(ref key) = idem_key {
                if let Err(e) = release_idempotency_key(&state.main_db, key, &request_hash) {
                    eprintln!("[propr::safety] release_idempotency_key failed (blocked): {e}");
                }
            }
        }
        let blocked_reason = format!("{code}: {reason}");
        if let Err(e) = append_audit_log(
            &state.main_db,
            &AuditLogEntry {
                idempotency_key: idem_key.as_deref(),
                venue: "propr",
                account_id: body.account_id.trim(),
                symbol: body.symbol.trim(),
                side: &body.side,
                order_kind: &body.order_kind,
                quantity: body.quantity,
                requested_price,
                filled_price: None,
                filled_qty: Some(0.0),
                status: "blocked",
                rail_blocked_reason: Some(&blocked_reason),
                response_json: None,
                created_at_ms: now_ms,
            },
        ) {
            eprintln!("[propr::safety] append_audit_log failed (blocked): {e}");
        }
        let http_status = StatusCode::from_u16(status).unwrap_or(StatusCode::FORBIDDEN);
        return api_error(http_status, code, &reason);
    }

    let (creds_opt, _) = load_propr_credentials(&state);
    let Some(creds) = creds_opt else {
        if reserved_idem {
            if let Some(ref key) = idem_key {
                if let Err(e) = release_idempotency_key(&state.main_db, key, &request_hash) {
                    eprintln!("[propr::safety] release_idempotency_key failed (unconfigured): {e}");
                }
            }
        }
        return api_error(
            StatusCode::BAD_REQUEST,
            "PROPR_NOT_CONFIGURED",
            "Propr API Key chưa được cấu hình.",
        );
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
        reduce_only,
        close_position,
        body.position_side.as_deref(),
        body.position_id.as_deref(),
        &legs,
    ) {
        Ok(b) => b,
        Err(msg) => {
            if reserved_idem {
                if let Some(ref key) = idem_key {
                    if let Err(e) = release_idempotency_key(&state.main_db, key, &request_hash) {
                        eprintln!("[propr::safety] release_idempotency_key failed (invalid): {e}");
                    }
                }
            }
            return api_error(StatusCode::BAD_REQUEST, "PROPR_ORDER_INVALID", &msg);
        }
    };

    let payload = serde_json::to_value(&batch).unwrap_or_else(|_| json!({}));
    let path = format!(
        "/accounts/{}/orders",
        encode_uri_component(body.account_id.trim())
    );
    match propr_request(&state, "POST", &path, &creds, Some(&payload)).await {
        Ok(res) => {
            // Retain latest known account risk snapshot before clearing full propr_cache
            let _ = resolve_account_risk_for_order(&state, &body.account_id);
            *state.propr_cache.lock() = None;
            let recon = reconcile_order_fill(body.quantity, &res);
            let done_ms = chrono::Utc::now().timestamp_millis();
            let mut signal_link_json: Option<Value> = None;
            let mut signal_link_error: Option<String> = None;
            if let Some(sig_id) = body
                .signal_id
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                if reduce_only || close_position {
                    let msg = "Exit/reduce-only order cannot be auto-linked as a signal entry".to_string();
                    signal_link_error = Some(msg.clone());
                    signal_link_json = Some(json!({
                        "linked": false,
                        "signalId": sig_id,
                        "error": msg,
                    }));
                } else if let Some(fill_px) = recon.filled_price {
                    if let Some(venue_order_id) = extract_filled_venue_order_id(&res) {
                        let source_divergence_bps = reference_price
                            .filter(|p| p.is_finite() && *p > 0.0)
                            .map(|ref_px| ((fill_px - ref_px) / ref_px) * 10_000.0);
                        let link_input = LinkExecutionInput {
                            execution_source: "propr".to_string(),
                            execution_venue_order_id: venue_order_id.clone(),
                            actual_fill_price: fill_px,
                            mt5_ticket: None,
                            source_divergence_bps,
                            verified_by_broker: true,
                            now_ms: done_ms,
                        };
                        let db_clone = Arc::clone(&state.main_db);
                        let sig_id_owned = sig_id.to_string();
                        let ord_symbol = body.symbol.clone();
                        let ord_account = body.account_id.clone();
                        let ord_side = body.side.clone();
                        match tokio::task::spawn_blocking(move || {
                            validate_and_link_propr_fill(
                                &db_clone,
                                &sig_id_owned,
                                &ord_account,
                                &ord_symbol,
                                &ord_side,
                                &link_input,
                            )
                        })
                        .await
                        {
                            Ok(Ok(linked)) => {
                                signal_link_json = Some(json!({
                                    "linked": true,
                                    "signalId": linked.record.id,
                                    "executionVenueOrderId": venue_order_id,
                                    "actualFillPrice": fill_px,
                                    "sourceDivergenceBps": source_divergence_bps,
                                    "verifiedByBroker": linked.verified_by_broker,
                                }));
                            }
                            Ok(Err(err)) => {
                                signal_link_error = Some(err.clone());
                                signal_link_json = Some(json!({
                                    "linked": false,
                                    "signalId": sig_id,
                                    "error": err,
                                }));
                            }
                            Err(err) => {
                                let msg = format!("Signal link task failed: {err}");
                                signal_link_error = Some(msg.clone());
                                signal_link_json = Some(json!({
                                    "linked": false,
                                    "signalId": sig_id,
                                    "error": msg,
                                }));
                            }
                        }
                    } else {
                        let msg = "Propr fill response lacked a filled entry orderId".to_string();
                        signal_link_error = Some(msg.clone());
                        signal_link_json = Some(json!({
                            "linked": false,
                            "signalId": sig_id,
                            "error": msg,
                        }));
                    }
                } else {
                    signal_link_json = Some(json!({
                        "linked": false,
                        "signalId": sig_id,
                        "reason": "order_not_filled",
                    }));
                }
            }
            let mut resp_body = json!({
                "ok": true,
                "orders": res.get("data").cloned().unwrap_or_else(|| json!([])),
                "orderGroupId": batch.order_group_id,
                "fillStatus": recon.fill_status,
                "filledQty": recon.filled_qty,
                "filledPrice": recon.filled_price,
                "remainingQty": recon.remaining_qty,
                "discrepancy": recon.discrepancy,
            });
            if let (Some(obj), Some(link_val)) = (resp_body.as_object_mut(), signal_link_json) {
                obj.insert("signalLink".into(), link_val);
            }
            let audit_note = match (&recon.discrepancy, &signal_link_error) {
                (Some(d), Some(e)) => Some(format!("{d}; signal_link_error: {e}")),
                (Some(d), None) => Some(d.clone()),
                (None, Some(e)) => Some(format!("signal_link_error: {e}")),
                (None, None) => None,
            };
            if let Err(e) = append_audit_log(
                &state.main_db,
                &AuditLogEntry {
                    idempotency_key: idem_key.as_deref(),
                    venue: "propr",
                    account_id: body.account_id.trim(),
                    symbol: body.symbol.trim(),
                    side: &body.side,
                    order_kind: &body.order_kind,
                    quantity: body.quantity,
                    requested_price,
                    filled_price: recon.filled_price,
                    filled_qty: Some(recon.filled_qty),
                    status: &recon.fill_status,
                    rail_blocked_reason: audit_note.as_deref(),
                    response_json: Some(&resp_body),
                    created_at_ms: done_ms,
                },
            ) {
                eprintln!("[propr::safety] append_audit_log failed (fill): {e}");
            }
            if let Some(ref key) = idem_key {
                if let Err(e) = store_idempotency_key(
                    &state.main_db,
                    key,
                    &request_hash,
                    StatusCode::OK.as_u16(),
                    &resp_body,
                    done_ms,
                    IDEMPOTENCY_TTL_MS,
                ) {
                    eprintln!("[propr::safety] store_idempotency_key failed (fill): {e}");
                }
            }
            Json(resp_body).into_response()
        }
        Err(err) => {
            let done_ms = chrono::Utc::now().timestamp_millis();
            if let Err(e) = append_audit_log(
                &state.main_db,
                &AuditLogEntry {
                    idempotency_key: idem_key.as_deref(),
                    venue: "propr",
                    account_id: body.account_id.trim(),
                    symbol: body.symbol.trim(),
                    side: &body.side,
                    order_kind: &body.order_kind,
                    quantity: body.quantity,
                    requested_price,
                    filled_price: None,
                    filled_qty: Some(0.0),
                    status: "venue_rejected",
                    rail_blocked_reason: Some(&err.message),
                    response_json: None,
                    created_at_ms: done_ms,
                },
            ) {
                eprintln!("[propr::safety] append_audit_log failed (venue_rejected): {e}");
            }
            if let Some(ref key) = idem_key {
                let status_u16 = if err.status >= 400 && err.status < 500 {
                    err.status
                } else {
                    StatusCode::BAD_GATEWAY.as_u16()
                };
                let code_str = if err.is_unauthorized() {
                    "PROPR_UNAUTHORIZED"
                } else {
                    "PROPR_ORDER_REJECTED"
                };
                let err_json = json!({
                    "ok": false,
                    "success": false,
                    "error": format!("Propr order rejected ({}): {}", err.status, err.message),
                    "code": code_str,
                });
                if let Err(e) = store_idempotency_key(
                    &state.main_db,
                    key,
                    &request_hash,
                    status_u16,
                    &err_json,
                    done_ms,
                    IDEMPOTENCY_TTL_MS,
                ) {
                    eprintln!("[propr::safety] store_idempotency_key failed (venue_rejected): {e}");
                }
            }
            map_propr_err(err, "PROPR_ORDER_REJECTED", "Propr order rejected")
        }
    }
}

pub async fn get_propr_safety(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Truy cập safety rails Propr yêu cầu localhost hoặc LAN PIN."));
    }
    let (config, env_kill_switch_override) = load_safety_config(&state.main_db);
    let audit_log = list_recent_audit_logs(&state.main_db, 50).unwrap_or_default();
    ok_json(json!({
        "config": config,
        "envKillSwitchOverride": env_kill_switch_override,
        "auditLog": audit_log
    }))
}

pub async fn put_propr_safety(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Cập nhật safety rails Propr yêu cầu localhost hoặc LAN PIN."));
    }
    let Ok(cfg) = serde_json::from_slice::<SafetyConfig>(&raw_body) else {
        return api_error(
            StatusCode::BAD_REQUEST,
            "INVALID_BODY",
            "Invalid JSON safety config payload",
        );
    };
    if let Err(msg) = validate_safety_config(&cfg) {
        return api_error(StatusCode::BAD_REQUEST, "VALIDATION_ERROR", &msg);
    }
    if let Err(err) = save_safety_config(&state.main_db, &cfg) {
        return api_error(StatusCode::INTERNAL_SERVER_ERROR, "SAVE_FAILED", &err);
    }
    let now_ms = chrono::Utc::now().timestamp_millis();
    let cfg_json = serde_json::to_value(&cfg).unwrap_or_else(|_| json!({}));
    if let Err(e) = append_audit_log(
        &state.main_db,
        &AuditLogEntry {
            idempotency_key: None,
            venue: "system",
            account_id: "global",
            symbol: "*",
            side: "config",
            order_kind: "safety_config",
            quantity: 0.0,
            requested_price: None,
            filled_price: None,
            filled_qty: None,
            status: "config_updated",
            rail_blocked_reason: None,
            response_json: Some(&cfg_json),
            created_at_ms: now_ms,
        },
    ) {
        eprintln!("[propr::safety] append_audit_log failed (config_updated): {e}");
    }
    let (effective, env_kill_switch_override) = load_safety_config(&state.main_db);
    ok_json(json!({
        "config": effective,
        "envKillSwitchOverride": env_kill_switch_override
    }))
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
    let _stop_lock = state.propr_stop_lock.lock().await;
    let cancel_all = matches!(q.all.as_deref(), Some("1") | Some("true"));
    if q.account_id.trim().is_empty()
        || (!cancel_all
            && q.order_id
                .as_deref()
                .map(str::trim)
                .unwrap_or("")
                .is_empty())
    {
        return api_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Cần orderId hoặc all=1 để hủy lệnh Propr.",
        );
    }
    let (creds_opt, _) = load_propr_credentials(&state);
    let Some(creds) = creds_opt else {
        return api_error(
            StatusCode::BAD_REQUEST,
            "PROPR_NOT_CONFIGURED",
            "Propr API Key chưa được cấu hình.",
        );
    };

    let enc_acc = encode_uri_component(q.account_id.trim());
    if cancel_all {
        let base_q = q
            .symbol
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .map(|s| format!("&base={}", encode_uri_component(&resolve_propr_asset(s).base)))
            .unwrap_or_default();
        let list_path = format!("/accounts/{enc_acc}/orders?status=open&limit=100{base_q}");
        let open_res = match propr_request(&state, "GET", &list_path, &creds, None).await {
            Ok(v) => v,
            Err(err) => return map_propr_err(err, "PROPR_CANCEL_FAILED", "Propr cancel failed"),
        };
        let open_orders = open_res["data"].as_array().cloned().unwrap_or_default();
        let mut cancelled = Vec::new();
        for ord in open_orders {
            let Some(oid) = ord["orderId"].as_str().map(str::trim).filter(|s| !s.is_empty()) else {
                continue;
            };
            let cpath = format!(
                "/accounts/{enc_acc}/orders/{}/cancel",
                encode_uri_component(oid)
            );
            match propr_request(&state, "POST", &cpath, &creds, None).await {
                Ok(res) => cancelled.push(res),
                Err(e) if e.status == 400 => continue,
                Err(err) => return map_propr_err(err, "PROPR_CANCEL_FAILED", "Propr cancel failed"),
            }
        }
        *state.propr_cache.lock() = None;
        let count = cancelled.len();
        ok_json(json!({ "orders": cancelled, "cancelledCount": count }))
    } else {
        let oid = q.order_id.as_deref().unwrap_or("").trim();
        let path = format!(
            "/accounts/{enc_acc}/orders/{}/cancel",
            encode_uri_component(oid)
        );
        match propr_request(&state, "POST", &path, &creds, None).await {
            Ok(order) => {
                *state.propr_cache.lock() = None;
                ok_json(json!({ "order": order }))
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
        return api_error(
            StatusCode::BAD_REQUEST,
            "INVALID_BODY",
            "Invalid JSON TP/SL payload",
        );
    };
    if body.account_id.trim().is_empty()
        || body.symbol.trim().is_empty()
        || body.position_id.trim().is_empty()
        || !matches!(body.position_side.as_str(), "long" | "short")
        || !body.quantity.is_finite()
        || body.quantity <= 0.0
    {
        return api_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Invalid TP/SL update fields",
        );
    }

    // Unconditional positive finite validation + strict kind validation (independent of markPrice)
    if let Some(tp) = body.tp_price {
        if !tp.is_finite() || tp <= 0.0 {
            return api_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "tpPrice must be positive",
            );
        }
    }
    if let Some(sl) = body.sl_price {
        if !sl.is_finite() || sl <= 0.0 {
            return api_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "slPrice must be positive",
            );
        }
    }
    if let Some(ref legs) = body.conditional_legs {
        if legs.len() > 10 {
            return api_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Too many conditional legs (max 10)",
            );
        }
        for leg in legs {
            if !matches!(leg.kind.as_str(), "tp" | "sl") {
                return api_error(
                    StatusCode::BAD_REQUEST,
                    "VALIDATION_ERROR",
                    &format!("Unsupported conditional leg kind: {}", leg.kind),
                );
            }
            if !leg.trigger_price.is_finite()
                || leg.trigger_price <= 0.0
                || !leg.quantity.is_finite()
                || leg.quantity <= 0.0
                || leg.limit_price.is_some_and(|p| !p.is_finite() || p <= 0.0)
            {
                return api_error(
                    StatusCode::BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Conditional leg triggerPrice, quantity, and limitPrice must be positive",
                );
            }
        }
    }
    if let Some(mp) = body.mark_price {
        if !mp.is_finite() || mp <= 0.0 {
            return api_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "markPrice must be positive",
            );
        }
    }

    let (creds_opt, _) = load_propr_credentials(&state);
    let Some(creds) = creds_opt else {
        return api_error(
            StatusCode::BAD_REQUEST,
            "PROPR_NOT_CONFIGURED",
            "Propr API Key chưa được cấu hình.",
        );
    };

    let _stop_lock = state.propr_stop_lock.lock().await;
    let ref_px = body.mark_price.filter(|p| *p > 0.0).unwrap_or(0.0);
    let is_long = body.position_side == "long";
    if ref_px > 0.0 {
        if let Some(ref legs) = body.conditional_legs {
            for leg in legs {
                if leg.kind == "tp" {
                    let ok = if is_long {
                        leg.trigger_price > ref_px
                    } else {
                        leg.trigger_price < ref_px
                    };
                    if !ok {
                        return api_error(
                            StatusCode::BAD_REQUEST,
                            "PROPR_INVALID_TP",
                            "Take Profit violates mark price direction",
                        );
                    }
                } else {
                    let ok = if is_long {
                        leg.trigger_price < ref_px
                    } else {
                        leg.trigger_price > ref_px
                    };
                    if !ok {
                        return api_error(
                            StatusCode::BAD_REQUEST,
                            "PROPR_INVALID_SL",
                            "Stop Loss violates mark price direction",
                        );
                    }
                }
            }
        } else {
            if let Some(tp) = body.tp_price {
                let ok = if is_long { tp > ref_px } else { tp < ref_px };
                if !ok {
                    return api_error(
                        StatusCode::BAD_REQUEST,
                        "PROPR_INVALID_TP",
                        "Take Profit violates mark price direction",
                    );
                }
            }
            if let Some(sl) = body.sl_price {
                let ok = if is_long { sl < ref_px } else { sl > ref_px };
                if !ok {
                    return api_error(
                        StatusCode::BAD_REQUEST,
                        "PROPR_INVALID_SL",
                        "Stop Loss violates mark price direction",
                    );
                }
            }
        }
    }

    let preset = resolve_propr_asset(&body.symbol);
    let enc_acc = encode_uri_component(body.account_id.trim());
    let list_path = format!("/accounts/{enc_acc}/orders?limit=100");
    let existing = match propr_request(&state, "GET", &list_path, &creds, None).await {
        Ok(v) if body.auto_break_even.is_some() && !v["data"].is_array() => {
            return api_error(StatusCode::BAD_GATEWAY, "BE_ORDERS", "Cannot verify current stops.");
        }
        Ok(v) => v["data"].as_array().cloned().unwrap_or_default(),
        Err(err) => {
            return map_propr_err(err, "PROPR_TPSL_REJECTED", "Propr TP/SL update rejected");
        }
    };

    let sl = match body.conditional_legs.as_deref() {
        None => body.sl_price,
        Some(legs) => {
            let mut stops = legs.iter().filter(|l| l.kind == "sl");
            stops
                .next()
                .filter(|l| {
                    l.quantity == body.quantity && l.limit_price.is_none() && stops.next().is_none()
                })
                .map(|l| l.trigger_price)
        }
    };
    let watch = if let Some(basis) = body.auto_break_even {
        let conflict = || {
            api_error(
                StatusCode::CONFLICT,
                "BE_CHANGED",
                "Position, costs or stop changed. Refresh before confirming break-even.",
            )
        };
        let Some(stop) = sl else { return conflict() };
        let Ok(positions) = propr_request(
            &state,
            "GET",
            &format!("/accounts/{enc_acc}/positions?limit=100"),
            &creds,
            None,
        )
        .await
        else {
            return conflict();
        };
        let Some(position) = positions["data"].as_array().and_then(|rows| {
            rows.iter().find(|p| {
                p["positionId"] == body.position_id
                    && p["status"] == "open"
                    && p["asset"] == preset.asset
                    && p["positionSide"] == body.position_side
                    && p["accountId"] == body.account_id
            })
        }) else {
            return conflict();
        };
        let dir = if is_long { 1.0 } else { -1.0 };
        let mark = to_f64(&position["markPrice"], 0.0);
        let net = break_even::target(
            is_long,
            basis.entry,
            body.quantity,
            to_f64(&position["cumulativeTradingFees"], f64::NAN),
            basis.funding,
            basis.rate,
            preset.price_decimals,
        );
        if to_f64(&position["entryPrice"], 0.0) != basis.entry
            || to_f64(&position["quantity"], 0.0).abs() != body.quantity
            || to_f64(&position["cumulativeFunding"], f64::NAN) != basis.funding
            || mark <= 0.0
            || (mark - stop) * dir <= 0.0
            || net != Some(stop)
        {
            return conflict();
        }
        let current: Vec<_> = existing
            .iter()
            .filter(|o| break_even::active_stop(o, &body.position_id, &preset.asset))
            .collect();
        let mut watch = break_even::Watch {
            account: body.account_id.clone(),
            position: body.position_id.clone(),
            asset: preset.asset.clone(),
            side: body.position_side.clone(),
            basis,
            stop,
        };
        if watch.basis.watch_only {
            let [old] = current.as_slice() else {
                return conflict();
            };
            let px = to_f64(&old["triggerPrice"], 0.0);
            if old["type"] != "stop_market"
                || old["positionId"] != body.position_id
                || to_f64(&old["quantity"], 0.0) != body.quantity
                || px <= 0.0
                || (px - stop) * dir < 0.0
            {
                return conflict();
            }
            watch.stop = px;
            if watch.save(&state, &creds.env).is_err() {
                return api_error(
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "BE_STORAGE",
                    "Cannot save BE tracking",
                );
            }
            *state.propr_cache.lock() = None;
            return ok_json(json!({"orders": [], "cancelledOrderIds": [], "autoBreakEven": true}));
        }
        if current.iter().any(|o| {
            let px = to_f64(&o["triggerPrice"], 0.0);
            px <= 0.0 || (stop - px) * dir <= 0.0
        }) {
            return conflict();
        }
        Some(watch)
    } else {
        None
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
            _ => ord["asset"]
                .as_str()
                .unwrap_or("")
                .eq_ignore_ascii_case(&preset.asset),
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
            let cpath = format!(
                "/accounts/{enc_acc}/orders/{}/cancel",
                encode_uri_component(oid)
            );
            match propr_request(&state, "POST", &cpath, &creds, None).await {
                Ok(_) => cancelled_ids.push(oid.to_string()),
                Err(e) if e.status == 400 && e.message.contains("order_status_invalid") => {}
                Err(e) => {
                    return map_propr_err(e, "PROPR_TPSL_REJECTED", "Propr TP/SL update rejected");
                }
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
        let ppath = format!("/accounts/{enc_acc}/orders");
        let pval = serde_json::to_value(&batch).unwrap_or_else(|_| json!({}));
        match propr_request(&state, "POST", &ppath, &creds, Some(&pval)).await {
            Ok(r) => r.get("data").cloned().unwrap_or_else(|| json!([])),
            Err(e) => {
                return map_propr_err(e, "PROPR_TPSL_REJECTED", "Propr TP/SL update rejected");
            }
        }
    } else {
        json!([])
    };

    *state.propr_cache.lock() = None;
    let saved = if let Some(watch) = watch {
        watch.save(&state, &creds.env)
    } else if body.conditional_legs.is_some() && sl.is_none() {
        break_even::forget(&state, &creds.env, &body.account_id, &body.position_id)
    } else {
        Ok(())
    };
    if saved.is_err() {
        return api_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            "BE_STORAGE",
            "Orders updated. Could not save BE tracking.",
        );
    }
    ok_json(json!({
        "cancelledOrderIds": cancelled_ids,
        "orders": created
    }))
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
        return api_error(
            StatusCode::BAD_REQUEST,
            "PROPR_NOT_CONFIGURED",
            "Propr API Key chưa được cấu hình.",
        );
    }

    let (initial_events, rx, sub_guard) = state.propr_ws.subscribe_with_state(&state);
    let initial = stream::iter(
        initial_events
            .into_iter()
            .map(|evt| Ok::<Event, Infallible>(Event::default().data(evt.to_string()))),
    );
    let updates = stream::unfold((rx, sub_guard), |(mut rx, guard)| async move {
        loop {
            match rx.recv().await {
                Ok(evt) => {
                    return Some((
                        Ok::<Event, Infallible>(Event::default().data(evt.to_string())),
                        (rx, guard),
                    ));
                }
                Err(RecvError::Lagged(_)) => continue,
                Err(RecvError::Closed) => return None,
            }
        }
    });
    let sse = Sse::new(crate::http::sse::until_shutdown(
        Box::pin(initial.chain(updates)),
        state.subscribe_shutdown(),
    ))
    .keep_alive(KeepAlive::new().interval(Duration::from_secs(15)).text("heartbeat"));

    let mut resp = sse.into_response();
    let h = resp.headers_mut();
    h.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("no-cache, no-transform"),
    );
    h.insert("x-accel-buffering", HeaderValue::from_static("no"));
    resp
}
