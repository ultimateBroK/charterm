use crate::exness::account::{
    build_order_idempotency_key, cancel_order, close_position, fetch_account_info,
    fetch_deals_history, fetch_operation_status, fetch_orders_history, fetch_snapshot,
    format_decimal_with_digits, format_volume_with_step, modify_order, open_position,
    place_pending_order, ExnessOperationStatus,
};
use crate::exness::config::{
    clear_exness_credentials, get_exness_config_status, save_exness_credentials,
    upsert_saved_account, ExnessSavedAccount,
};
use crate::exness::market::{fetch_conditions, fetch_instruments};
use crate::exness::symbol_map::{canonical_from_exness, exness_symbol_for};
use crate::exness::ws_hub::ExnessStreamEvent;
use crate::http::guard::api_error;
use crate::propr::safety::{append_audit_log, AuditLogEntry};
use crate::state::AppState;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::Utc;
use futures_util::stream::Stream;
use serde::Deserialize;
use serde_json::{json, Value};
use std::convert::Infallible;
use std::sync::Arc;
use std::time::Duration;
use tokio_stream::wrappers::BroadcastStream;
use tokio_stream::StreamExt;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExnessConfigBody {
    pub action: Option<String>,
    pub api_key: Option<String>,
    pub private_key: Option<String>,
    pub account_id: Option<String>,
    pub discovery_base_url: Option<String>,
}

#[derive(Deserialize)]
pub struct SnapshotQuery {
    pub symbol: Option<String>,
}

#[derive(Deserialize)]
pub struct InstrumentsQuery {
    pub tradable_only: Option<bool>,
}

#[derive(Deserialize)]
pub struct HistoryQuery {
    pub kind: Option<String>,
    pub from: Option<String>,
    pub to: Option<String>,
    pub limit: Option<usize>,
    pub cursor: Option<String>,
}

#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "snake_case")]
pub enum ExnessOrderCommand {
    OpenPosition {
        symbol: String,
        side: String,
        volume: f64,
        #[serde(default)]
        stop_loss_price: Option<f64>,
        #[serde(default)]
        take_profit_price: Option<f64>,
        #[serde(default)]
        idempotency_key: Option<String>,
    },
    PlaceOrder {
        symbol: String,
        side: String,
        order_type: String,
        volume: f64,
        price: f64,
        #[serde(default)]
        stop_loss_price: Option<f64>,
        #[serde(default)]
        take_profit_price: Option<f64>,
        #[serde(default)]
        idempotency_key: Option<String>,
    },
    ModifyOrder {
        order_id: String,
        symbol: String,
        #[serde(default)]
        price: Option<f64>,
        #[serde(default)]
        stop_loss_price: Option<f64>,
        #[serde(default)]
        take_profit_price: Option<f64>,
        #[serde(default)]
        idempotency_key: Option<String>,
    },
    CancelOrder {
        order_id: String,
        #[serde(default)]
        idempotency_key: Option<String>,
    },
    ClosePosition {
        position_id: String,
        #[serde(default)]
        symbol: Option<String>,
        #[serde(default)]
        volume: Option<f64>,
        #[serde(default)]
        idempotency_key: Option<String>,
    },
    CloseAll {
        #[serde(default)]
        idempotency_key: Option<String>,
    },
    CancelAll {
        #[serde(default)]
        idempotency_key: Option<String>,
    },
}

fn exn_err(status: StatusCode, msg: &str) -> Response {
    api_error(status, "EXNESS_ERROR", msg)
}

pub async fn get_exness_config(State(state): State<Arc<AppState>>) -> Response {
    let status = get_exness_config_status(&state.exness_config_path);
    Json(status).into_response()
}

pub async fn post_exness_config(
    State(state): State<Arc<AppState>>,
    Json(body): Json<ExnessConfigBody>,
) -> Response {
    if body.action.as_deref() == Some("clear") {
        if let Err(e) = clear_exness_credentials(&state.exness_config_path) {
            return exn_err(StatusCode::INTERNAL_SERVER_ERROR, &e);
        }
        state.exness_ws.invalidate_client();
        return Json(get_exness_config_status(&state.exness_config_path)).into_response();
    }

    if body.action.as_deref() == Some("test") || body.action.as_deref() == Some("verify") {
        // If user provided fresh credentials in the form, test with those temporarily; otherwise use stored config.
        let (client, save_after) = if let (Some(k), Some(pk), Some(acct_id)) = (
            body.api_key.as_deref().map(str::trim).filter(|s| !s.is_empty()),
            body.private_key.as_deref().map(str::trim).filter(|s| !s.is_empty()),
            body.account_id.as_deref().map(str::trim).filter(|s| !s.is_empty()),
        ) {
            let discovery = body
                .discovery_base_url
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or(crate::exness::config::DEFAULT_EXNESS_DISCOVERY_URL)
                .to_string();
            let creds = crate::exness::config::ExnessCredentials {
                api_key: k.to_string(),
                private_key: pk.to_string(),
                account_id: acct_id.to_string(),
                discovery_base_url: discovery,
            };
            match crate::exness::client::ExnessClient::new(state.http.clone(), creds) {
                Ok(c) => (std::sync::Arc::new(c), false),
                Err(e) => return exn_err(StatusCode::BAD_REQUEST, &e),
            }
        } else {
            match state.exness_ws.get_or_build_client() {
                Ok(c) => (c, true),
                Err(e) => return exn_err(StatusCode::BAD_REQUEST, &e),
            }
        };
        match client.resolve_access_point(true).await {
            Ok(ap) => {
                let acct = fetch_account_info(&client).await;
                let limits = client.ensure_limits(true).await;
                return match acct {
                    Ok(info) => {
                        if save_after {
                            let _ = upsert_saved_account(
                                &state.exness_config_path,
                                ExnessSavedAccount {
                                    account_id: info.account_id.clone(),
                                    account_type: info.account_type.clone(),
                                    is_demo: info.is_demo,
                                    currency: info.currency.clone(),
                                    leverage: info.leverage.clone(),
                                },
                            );
                        }
                        Json(json!({
                            "ok": true,
                            "accessPoint": ap,
                            "account": info,
                            "limits": limits.ok(),
                            "config": get_exness_config_status(&state.exness_config_path),
                        }))
                        .into_response()
                    }
                    Err(e) => exn_err(
                        StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_GATEWAY),
                        &e.to_string(),
                    ),
                };
            }
            Err(e) => {
                return exn_err(
                    StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_GATEWAY),
                    &e.to_string(),
                )
            }
        }
    }

    let api_key = body.api_key.as_deref().unwrap_or("");
    let account_id = body.account_id.as_deref().unwrap_or("");
    if let Err(e) = save_exness_credentials(
        &state.exness_config_path,
        api_key,
        body.private_key.as_deref(),
        account_id,
        body.discovery_base_url.as_deref(),
    ) {
        return exn_err(StatusCode::BAD_REQUEST, &e);
    }
    state.exness_ws.invalidate_client();
    // Best-effort resolve account metadata so it immediately appears in the Saved Accounts Select.
    if let Ok(client) = state.exness_ws.get_or_build_client() {
        if let Ok(info) = fetch_account_info(&client).await {
            let _ = upsert_saved_account(
                &state.exness_config_path,
                ExnessSavedAccount {
                    account_id: info.account_id,
                    account_type: info.account_type,
                    is_demo: info.is_demo,
                    currency: info.currency,
                    leverage: info.leverage,
                },
            );
        }
    }
    let status = get_exness_config_status(&state.exness_config_path);
    Json(status).into_response()
}

pub async fn get_exness_snapshot(
    State(state): State<Arc<AppState>>,
    Query(q): Query<SnapshotQuery>,
) -> Response {
    let status = get_exness_config_status(&state.exness_config_path);
    if !status.configured {
        return Json(json!({
            "configured": false,
            "error": "not_configured",
            "config": status,
        }))
        .into_response();
    }

    let raw_symbol = q
        .symbol
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("XAUUSD")
        .to_ascii_uppercase();
    let exn_symbol = exness_symbol_for(&raw_symbol);

    let client = match state.exness_ws.get_or_build_client() {
        Ok(c) => c,
        Err(e) => return exn_err(StatusCode::BAD_REQUEST, &e),
    };

    // Start dual WS streams lazily on first snapshot visit.
    state.exness_ws.ensure_started(&raw_symbol);

    // Reuse cached account_info & conditions (60s TTL) so routine snapshot polls make 1 upstream call.
    const META_CACHE_TTL_MS: i64 = 60_000;
    let cached_acct = state.exness_ws.cached_account_info(META_CACHE_TTL_MS);
    let cached_cond = state.exness_ws.cached_conditions(&raw_symbol, META_CACHE_TTL_MS);

    let (limits_res, account_res, snapshot_res, cond_res) = tokio::join!(
        client.ensure_limits(false),
        async {
            if let Some(a) = cached_acct {
                Ok(a)
            } else {
                fetch_account_info(&client).await
            }
        },
        fetch_snapshot(&client),
        async {
            if let Some(c) = cached_cond {
                Ok(c)
            } else {
                fetch_conditions(&client, &raw_symbol).await
            }
        },
    );

    let account = match account_res {
        Ok(a) => {
            state.exness_ws.cache_account_info(a.clone());
            a
        }
        Err(e) => {
            return Json(json!({
                "configured": true,
                "offline": true,
                "error": e.to_string(),
                "errorCode": e.code,
                "cloudflareBlocked": e.cloudflare_blocked,
                "config": status,
            }))
            .into_response();
        }
    };

    if let Ok(snap) = snapshot_res.as_ref() {
        state.exness_ws.apply_snapshot_silent(snap.clone());
    }
    let conditions = match cond_res {
        Ok(c) => {
            state.exness_ws.cache_conditions(&raw_symbol, c.clone());
            Some(c)
        }
        Err(_) => state
            .exness_ws
            .live_state()
            .conditions_cache
            .get(&raw_symbol)
            .cloned(),
    };

    let snapshot = snapshot_res.ok().unwrap_or_else(|| {
        let live_fb = state.exness_ws.live_state();
        crate::exness::account::ExnessSnapshot {
            account_state: live_fb.account_state.clone().unwrap_or_default(),
            orders: live_fb.orders.clone(),
            positions: live_fb.positions.clone(),
        }
    });

    // Subscribe to every open position instrument so cross-symbol P&L stays live,
    // and subscribe to FX conversion pair(s) when viewing a cross pair (e.g. EURJPY -> USDJPY).
    for pos in &snapshot.positions {
        let inst = pos.instrument.trim().to_ascii_uppercase();
        if !inst.is_empty() && inst != exn_symbol {
            state.exness_ws.ensure_started(&inst);
        }
    }
    let acct_ccy = account.currency.to_ascii_uppercase();
    let mut fx_conversion_symbols: Vec<String> = Vec::new();
    if let Some(cond) = conditions.as_ref() {
        let quote = cond.quote_currency.to_ascii_uppercase();
        let base = cond.base_currency.to_ascii_uppercase();
        if !quote.is_empty() && quote != acct_ccy && base != acct_ccy {
            let direct_first = matches!(
                quote.as_str(),
                "EUR" | "GBP" | "AUD" | "NZD" | "XAU" | "XAG" | "BTC" | "ETH"
            );
            let fx_pair = if direct_first {
                format!("{quote}{acct_ccy}")
            } else {
                format!("{acct_ccy}{quote}")
            };
            state.exness_ws.ensure_started(&fx_pair);
            fx_conversion_symbols.push(fx_pair);
        }
    }

    // Populate conditions cache for any open position whose instrument differs from the chart symbol.
    let mut position_conditions = std::collections::HashMap::new();
    if let Some(cond) = conditions.as_ref() {
        position_conditions.insert(exn_symbol.clone(), cond.clone());
    }
    let cached_conds = state.exness_ws.live_state().conditions_cache;
    for pos in &snapshot.positions {
        let inst = pos.instrument.trim().to_ascii_uppercase();
        if inst.is_empty() || position_conditions.contains_key(&inst) {
            continue;
        }
        if let Some(cached) = cached_conds.get(&inst) {
            position_conditions.insert(inst, cached.clone());
        } else if let Ok(fetched) = fetch_conditions(&client, &inst).await {
            state.exness_ws.cache_conditions(&inst, fetched.clone());
            position_conditions.insert(inst, fetched);
        }
    }

    let live = state.exness_ws.live_state();
    let tick = live.ticks.get(&exn_symbol).cloned();
    let mut relevant_ticks = std::collections::HashMap::new();
    if let Some(t) = tick.as_ref() {
        relevant_ticks.insert(exn_symbol.clone(), t.clone());
    }
    for pos in &snapshot.positions {
        let inst = pos.instrument.trim().to_ascii_uppercase();
        if let Some(t) = live.ticks.get(&inst) {
            relevant_ticks.insert(inst, t.clone());
        }
    }
    for fx_sym in &fx_conversion_symbols {
        if let Some(t) = live.ticks.get(fx_sym) {
            relevant_ticks.insert(fx_sym.clone(), t.clone());
        }
    }
    let hmr_for_symbol: Vec<_> = live
        .hmr_periods
        .iter()
        .filter(|p| p.instrument.eq_ignore_ascii_case(&exn_symbol))
        .cloned()
        .collect();

    Json(json!({
        "configured": true,
        "offline": false,
        "symbol": raw_symbol,
        "exnessSymbol": exn_symbol,
        "canonicalSymbol": canonical_from_exness(&exn_symbol),
        "config": status,
        "account": account,
        "accountState": snapshot.account_state,
        "positions": snapshot.positions,
        "orders": snapshot.orders,
        "conditions": conditions,
        "positionConditions": position_conditions,
        "tick": tick,
        "ticks": relevant_ticks,
        "hmrPeriods": hmr_for_symbol,
        "allHmrPeriods": live.hmr_periods,
        "limits": limits_res.ok(),
        "ws": {
            "connectedTicks": live.connected_ticks,
            "connectedEvents": live.connected_events,
            "lastError": live.last_error,
        },
        "recentOperations": live.recent_operations,
        "serverTimeMs": Utc::now().timestamp_millis(),
    }))
    .into_response()
}

pub async fn get_exness_instruments(
    State(state): State<Arc<AppState>>,
    Query(q): Query<InstrumentsQuery>,
) -> Response {
    let client = match state.exness_ws.get_or_build_client() {
        Ok(c) => c,
        Err(e) => return exn_err(StatusCode::BAD_REQUEST, &e),
    };
    let tradable_only = q.tradable_only.unwrap_or(true);
    match fetch_instruments(&client, tradable_only).await {
        Ok(list) => {
            let items: Vec<Value> = list
                .into_iter()
                .map(|sym| {
                    let canonical = canonical_from_exness(&sym);
                    json!({ "instrument": sym, "canonical": canonical })
                })
                .collect();
            Json(json!({ "count": items.len(), "instruments": items })).into_response()
        }
        Err(e) => exn_err(
            StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_GATEWAY),
            &e.to_string(),
        ),
    }
}

pub async fn get_exness_history(
    State(state): State<Arc<AppState>>,
    Query(q): Query<HistoryQuery>,
) -> Response {
    let client = match state.exness_ws.get_or_build_client() {
        Ok(c) => c,
        Err(e) => return exn_err(StatusCode::BAD_REQUEST, &e),
    };
    let kind = q.kind.as_deref().unwrap_or("deals");
    let limit = q.limit.or(Some(50));
    let has_cursor = q.cursor.as_deref().map(str::trim).is_some_and(|s| !s.is_empty());
    let now = Utc::now();
    let default_from = (now - chrono::Duration::days(29)).to_rfc3339_opts(chrono::SecondsFormat::Secs, true);
    let default_to = now.to_rfc3339_opts(chrono::SecondsFormat::Secs, true);
    let from_eff = if !has_cursor && q.from.as_deref().map(str::trim).is_none_or(str::is_empty) {
        Some(default_from.as_str())
    } else {
        q.from.as_deref()
    };
    let to_eff = if !has_cursor && q.to.as_deref().map(str::trim).is_none_or(str::is_empty) {
        Some(default_to.as_str())
    } else {
        q.to.as_deref()
    };
    if kind == "orders" {
        match fetch_orders_history(
            &client,
            from_eff,
            to_eff,
            limit,
            q.cursor.as_deref(),
        )
        .await
        {
            Ok(page) => Json(json!({ "kind": "orders", "items": page.items, "nextCursor": page.next_cursor })).into_response(),
            Err(e) => exn_err(
                StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_GATEWAY),
                &e.to_string(),
            ),
        }
    } else {
        match fetch_deals_history(
            &client,
            from_eff,
            to_eff,
            limit,
            q.cursor.as_deref(),
        )
        .await
        {
            Ok(page) => Json(json!({ "kind": "deals", "items": page.items, "nextCursor": page.next_cursor })).into_response(),
            Err(e) => exn_err(
                StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_GATEWAY),
                &e.to_string(),
            ),
        }
    }
}

pub async fn get_exness_operation(
    State(state): State<Arc<AppState>>,
    Path(operation_id): Path<String>,
) -> Response {
    let client = match state.exness_ws.get_or_build_client() {
        Ok(c) => c,
        Err(e) => return exn_err(StatusCode::BAD_REQUEST, &e),
    };
    match fetch_operation_status(&client, &operation_id).await {
        Ok(op) => {
            state.exness_ws.record_operation(op.clone());
            Json(op).into_response()
        }
        Err(e) => exn_err(
            StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_GATEWAY),
            &e.to_string(),
        ),
    }
}

pub async fn post_exness_orders(
    State(state): State<Arc<AppState>>,
    Json(cmd): Json<ExnessOrderCommand>,
) -> Response {
    let client = match state.exness_ws.get_or_build_client() {
        Ok(c) => c,
        Err(e) => return exn_err(StatusCode::BAD_REQUEST, &e),
    };
    let account_id = client.account_id().to_string();
    let now_ms = Utc::now().timestamp_millis();

    match cmd {
        ExnessOrderCommand::OpenPosition {
            symbol,
            side,
            volume,
            stop_loss_price,
            take_profit_price,
            idempotency_key,
        } => {
            let cond = match state.exness_ws.cached_conditions(&symbol, 120_000) {
                Some(c) => c,
                None => match fetch_conditions(&client, &symbol).await {
                    Ok(c) => {
                        state.exness_ws.cache_conditions(&symbol, c.clone());
                        c
                    }
                    Err(e) => return exn_err(StatusCode::BAD_REQUEST, &e.to_string()),
                },
            };
            if cond.trade_mode != "enabled" {
                return exn_err(
                    StatusCode::FORBIDDEN,
                    &format!("MARKET_TRADE_DISABLED ({})", cond.trade_mode),
                );
            }
            let vol_str = match format_volume_with_step(volume, &cond.volume_step, &cond.volume_min, &cond.volume_max) {
                Ok(v) => v,
                Err(e) => return exn_err(StatusCode::BAD_REQUEST, &e),
            };
            let sl_str = stop_loss_price.map(|p| format_decimal_with_digits(p, cond.point_digits));
            let tp_str = take_profit_price.map(|p| format_decimal_with_digits(p, cond.point_digits));
            let idem = build_order_idempotency_key(idempotency_key.as_deref());
            match open_position(&client, &symbol, &side, vol_str, sl_str, tp_str, &idem).await {
                Ok(ack) => {
                    record_ack(&state, &ack.operation_id, &ack.client_request_id, &ack.status, now_ms);
                    let resp_val = serde_json::to_value(&ack).ok();
                    let _ = append_audit_log(
                        &state.main_db,
                        &AuditLogEntry {
                            idempotency_key: Some(&idem),
                            venue: "exness",
                            account_id: &account_id,
                            symbol: &symbol,
                            side: &side,
                            order_kind: "market",
                            quantity: volume,
                            requested_price: None,
                            filled_price: None,
                            filled_qty: None,
                            status: &ack.status,
                            rail_blocked_reason: None,
                            response_json: resp_val.as_ref(),
                            created_at_ms: now_ms,
                        },
                    );
                    (StatusCode::ACCEPTED, Json(ack)).into_response()
                }
                Err(e) => exn_err(
                    StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_GATEWAY),
                    &e.to_string(),
                ),
            }
        }
        ExnessOrderCommand::PlaceOrder {
            symbol,
            side,
            order_type,
            volume,
            price,
            stop_loss_price,
            take_profit_price,
            idempotency_key,
        } => {
            let cond = match state.exness_ws.cached_conditions(&symbol, 120_000) {
                Some(c) => c,
                None => match fetch_conditions(&client, &symbol).await {
                    Ok(c) => {
                        state.exness_ws.cache_conditions(&symbol, c.clone());
                        c
                    }
                    Err(e) => return exn_err(StatusCode::BAD_REQUEST, &e.to_string()),
                },
            };
            if cond.trade_mode != "enabled" {
                return exn_err(
                    StatusCode::FORBIDDEN,
                    &format!("MARKET_TRADE_DISABLED ({})", cond.trade_mode),
                );
            }
            let vol_str = match format_volume_with_step(volume, &cond.volume_step, &cond.volume_min, &cond.volume_max) {
                Ok(v) => v,
                Err(e) => return exn_err(StatusCode::BAD_REQUEST, &e),
            };
            let price_str = format_decimal_with_digits(price, cond.point_digits);
            let sl_str = stop_loss_price.map(|p| format_decimal_with_digits(p, cond.point_digits));
            let tp_str = take_profit_price.map(|p| format_decimal_with_digits(p, cond.point_digits));
            let idem = build_order_idempotency_key(idempotency_key.as_deref());
            match place_pending_order(&client, &symbol, &side, &order_type, vol_str, price_str, sl_str, tp_str, &idem).await {
                Ok(ack) => {
                    record_ack(&state, &ack.operation_id, &ack.client_request_id, &ack.status, now_ms);
                    let resp_val = serde_json::to_value(&ack).ok();
                    let _ = append_audit_log(
                        &state.main_db,
                        &AuditLogEntry {
                            idempotency_key: Some(&idem),
                            venue: "exness",
                            account_id: &account_id,
                            symbol: &symbol,
                            side: &side,
                            order_kind: &order_type,
                            quantity: volume,
                            requested_price: Some(price),
                            filled_price: None,
                            filled_qty: None,
                            status: &ack.status,
                            rail_blocked_reason: None,
                            response_json: resp_val.as_ref(),
                            created_at_ms: now_ms,
                        },
                    );
                    (StatusCode::ACCEPTED, Json(ack)).into_response()
                }
                Err(e) => exn_err(
                    StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_GATEWAY),
                    &e.to_string(),
                ),
            }
        }
        ExnessOrderCommand::ModifyOrder {
            order_id,
            symbol,
            price,
            stop_loss_price,
            take_profit_price,
            idempotency_key,
        } => {
            let digits = fetch_conditions(&client, &symbol)
                .await
                .map(|c| c.point_digits)
                .unwrap_or(5);
            let p_str = price.map(|p| format_decimal_with_digits(p, digits));
            let sl_str = stop_loss_price.map(|p| format_decimal_with_digits(p, digits));
            let tp_str = take_profit_price.map(|p| format_decimal_with_digits(p, digits));
            let idem = build_order_idempotency_key(idempotency_key.as_deref());
            match modify_order(&client, &order_id, p_str, sl_str, tp_str, &idem).await {
                Ok(ack) => {
                    record_ack(&state, &ack.operation_id, &ack.client_request_id, &ack.status, now_ms);
                    (StatusCode::ACCEPTED, Json(ack)).into_response()
                }
                Err(e) => exn_err(
                    StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_GATEWAY),
                    &e.to_string(),
                ),
            }
        }
        ExnessOrderCommand::CancelOrder {
            order_id,
            idempotency_key,
        } => {
            let idem = build_order_idempotency_key(idempotency_key.as_deref());
            match cancel_order(&client, &order_id, &idem).await {
                Ok(ack) => {
                    record_ack(&state, &ack.operation_id, &ack.client_request_id, &ack.status, now_ms);
                    (StatusCode::ACCEPTED, Json(ack)).into_response()
                }
                Err(e) => exn_err(
                    StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_GATEWAY),
                    &e.to_string(),
                ),
            }
        }
        ExnessOrderCommand::ClosePosition {
            position_id,
            symbol,
            volume,
            idempotency_key,
        } => {
            let vol_str = match (volume, symbol.as_deref()) {
                (Some(v), Some(sym)) => {
                    let cond = fetch_conditions(&client, sym).await.ok();
                    let step = cond.as_ref().map(|c| c.volume_step.as_str()).unwrap_or("0.01");
                    let min_v = cond.as_ref().map(|c| c.volume_min.as_str()).unwrap_or("0.01");
                    let max_v = cond.as_ref().map(|c| c.volume_max.as_str()).unwrap_or("200");
                    match format_volume_with_step(v, step, min_v, max_v) {
                        Ok(s) => Some(s),
                        Err(e) => return exn_err(StatusCode::BAD_REQUEST, &e),
                    }
                }
                (Some(v), None) => Some(format!("{v:.2}")),
                (None, _) => None,
            };
            let idem = build_order_idempotency_key(idempotency_key.as_deref());
            match close_position(&client, &position_id, vol_str, &idem).await {
                Ok(ack) => {
                    record_ack(&state, &ack.operation_id, &ack.client_request_id, &ack.status, now_ms);
                    (StatusCode::ACCEPTED, Json(ack)).into_response()
                }
                Err(e) => exn_err(
                    StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_GATEWAY),
                    &e.to_string(),
                ),
            }
        }
        ExnessOrderCommand::CloseAll { idempotency_key } => {
            let snap = match fetch_snapshot(&client).await {
                Ok(s) => s,
                Err(e) => return exn_err(StatusCode::BAD_GATEWAY, &e.to_string()),
            };
            let mut results = Vec::new();
            for (idx, pos) in snap.positions.iter().enumerate() {
                let idem = idempotency_key
                    .as_deref()
                    .map(|k| format!("{k}-{idx}"))
                    .unwrap_or_else(|| build_order_idempotency_key(None));
                match close_position(&client, &pos.position_id, None, &idem).await {
                    Ok(ack) => {
                        record_ack(&state, &ack.operation_id, &ack.client_request_id, &ack.status, now_ms);
                        results.push(json!({ "positionId": pos.position_id, "ok": true, "operationId": ack.operation_id }));
                    }
                    Err(e) => {
                        results.push(json!({ "positionId": pos.position_id, "ok": false, "error": e.to_string() }));
                    }
                }
            }
            (StatusCode::ACCEPTED, Json(json!({ "results": results }))).into_response()
        }
        ExnessOrderCommand::CancelAll { idempotency_key } => {
            let snap = match fetch_snapshot(&client).await {
                Ok(s) => s,
                Err(e) => return exn_err(StatusCode::BAD_GATEWAY, &e.to_string()),
            };
            let mut results = Vec::new();
            for (idx, ord) in snap.orders.iter().enumerate() {
                let idem = idempotency_key
                    .as_deref()
                    .map(|k| format!("{k}-{idx}"))
                    .unwrap_or_else(|| build_order_idempotency_key(None));
                match cancel_order(&client, &ord.order_id, &idem).await {
                    Ok(ack) => {
                        record_ack(&state, &ack.operation_id, &ack.client_request_id, &ack.status, now_ms);
                        results.push(json!({ "orderId": ord.order_id, "ok": true, "operationId": ack.operation_id }));
                    }
                    Err(e) => {
                        results.push(json!({ "orderId": ord.order_id, "ok": false, "error": e.to_string() }));
                    }
                }
            }
            (StatusCode::ACCEPTED, Json(json!({ "results": results }))).into_response()
        }
    }
}

pub async fn get_exness_stream(
    State(state): State<Arc<AppState>>,
) -> Sse<impl Stream<Item = Result<Event, Infallible>>> {
    let rx = state.exness_ws.subscribe();
    let stream = BroadcastStream::new(rx).filter_map(|msg| match msg {
        Ok(ev) => {
            let data = serde_json::to_string(&ev).unwrap_or_default();
            let event_name = match ev {
                ExnessStreamEvent::Tick { .. } => "tick",
                ExnessStreamEvent::AccountState { .. } => "account_state",
                ExnessStreamEvent::Snapshot { .. } => "snapshot",
                ExnessStreamEvent::TransactionEvent { .. } => "transaction_event",
                ExnessStreamEvent::HmrUpdate { .. } => "hmr_update",
                ExnessStreamEvent::Status { .. } => "status",
            };
            Some(Ok(Event::default().event(event_name).data(data)))
        }
        Err(_) => None,
    });
    Sse::new(stream).keep_alive(KeepAlive::new().interval(Duration::from_secs(15)))
}

fn record_ack(state: &AppState, op_id: &str, req_id: &str, status: &str, now_ms: i64) {
    if !op_id.is_empty() {
        state.exness_ws.record_operation(ExnessOperationStatus {
            operation_id: op_id.to_string(),
            client_request_id: Some(req_id.to_string()),
            status: status.to_string(),
            error_code: None,
            error_message: None,
            updated_at_ms: now_ms,
        });
    }
}
