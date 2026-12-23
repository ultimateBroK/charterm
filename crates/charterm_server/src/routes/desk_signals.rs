use crate::db::signal_repo::{
    get_signal_execution_breakdown, get_tracked_signal_by_id,
    is_signal_execution_verified_in_events, link_execution_for_account,
    list_broker_verified_signal_ids, list_signal_state_events, list_tracked_signals,
    strip_raw_snapshot_for_view, LinkExecutionInput, ListTrackedSignalsFilter,
    EXECUTION_LINKED_VERIFIED_PREFIX,
};
use crate::http::guard::encode_uri_component;
use crate::market::signal_lifecycle::{decorate_tracked_signal, is_terminal_status};
use crate::mt5::counterfactual::normalize_mt5_symbol;
use crate::propr::symbol_map::resolve_propr_asset;
use crate::propr::{load_propr_credentials, propr_request};
use crate::state::AppState;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::{json, Value};
use std::sync::Arc;

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ListSignalsQuery {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    pub setup: Option<String>,
    #[serde(alias = "execution_model")]
    pub execution_model: Option<String>,
    #[serde(alias = "status_group")]
    pub status_group: Option<String>,
    pub status: Option<String>,
    #[serde(alias = "execution_source")]
    pub execution_source: Option<String>,
    pub source: Option<String>,
    pub limit: Option<usize>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LinkExecutionBody {
    pub execution_source: String,
    pub execution_venue_order_id: String,
    pub actual_fill_price: f64,
    pub mt5_ticket: Option<i64>,
    pub source_divergence_bps: Option<f64>,
    #[serde(alias = "verify_broker")]
    pub verify_broker: Option<bool>,
}

const MAX_PROPR_ACCOUNTS_TO_SCAN: usize = 20;

fn parse_json_f64(val: &Value) -> Option<f64> {
    val.as_f64()
        .or_else(|| val.as_str().and_then(|s| s.trim().parse::<f64>().ok()))
        .filter(|x| x.is_finite())
}

pub(crate) fn normalize_trade_side(raw: &str) -> Option<&'static str> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "buy" | "long" => Some("buy"),
        "sell" | "short" => Some("sell"),
        _ => None,
    }
}

fn parse_mt5_ticket(explicit: Option<i64>, venue_order_id: &str) -> Option<i64> {
    let from_id = {
        let stripped = venue_order_id
            .strip_prefix("MT5-")
            .or_else(|| venue_order_id.strip_prefix("mt5-"))
            .unwrap_or(venue_order_id)
            .trim();
        stripped.parse::<i64>().ok().filter(|t| *t > 0)
    };
    match (explicit.filter(|t| *t > 0), from_id) {
        (Some(exp), Some(id_num)) if exp != id_num => None,
        (Some(exp), _) => Some(exp),
        (None, id_num) => id_num,
    }
}

fn verify_mt5_fill(
    state: &AppState,
    signal_symbol: &str,
    signal_stance: &str,
    venue_order_id: &str,
    mt5_ticket: Option<i64>,
) -> Result<(f64, i64, Option<String>), String> {
    let Some(target_side) = normalize_trade_side(signal_stance) else {
        return Err(format!(
            "Cannot verify MT5 fill with unknown signal side '{signal_stance}'"
        ));
    };
    let Some(ticket) = parse_mt5_ticket(mt5_ticket, venue_order_id) else {
        return Err(format!(
            "Cannot verify MT5 fill without a matching numeric ticket (orderId='{venue_order_id}')"
        ));
    };
    let target_sym = normalize_mt5_symbol(signal_symbol);
    let snap = state.mt5_worker.latest_snapshot();
    let account = crate::db::broker_exit::mt5_key(&snap);
    if let Some(deal) = snap.history.iter().find(|h| {
        h.ticket == ticket
            && normalize_mt5_symbol(&h.symbol) == target_sym
            && normalize_trade_side(&h.side) == Some(target_side)
            && h.open_price.is_finite()
            && h.open_price > 0.0
    }) {
        return Ok((deal.open_price, ticket, account));
    }
    if let Some(pos) = snap.positions.iter().find(|p| {
        p.ticket == ticket
            && normalize_mt5_symbol(&p.symbol) == target_sym
            && normalize_trade_side(&p.side) == Some(target_side)
            && p.open_price.is_finite()
            && p.open_price > 0.0
    }) {
        return Ok((pos.open_price, ticket, account));
    }
    Err(format!(
        "MT5 ticket #{ticket} ({target_side} {target_sym}) not found in MT5 history or open positions"
    ))
}

fn propr_order_matches_symbol(ord: &Value, signal_symbol: &str) -> bool {
    let ord_asset = ord
        .get("asset")
        .or_else(|| ord.get("symbol"))
        .or_else(|| ord.get("base"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let Some(raw) = ord_asset else {
        return false;
    };
    let preset = resolve_propr_asset(signal_symbol);
    let ord_up = raw.to_ascii_uppercase();
    ord_up == preset.asset.to_ascii_uppercase()
        || ord_up == preset.base.to_ascii_uppercase()
        || ord_up == preset.charterm_symbol.to_ascii_uppercase()
        || normalize_mt5_symbol(raw) == normalize_mt5_symbol(signal_symbol)
}

fn propr_order_matches_side(ord: &Value, signal_stance: &str) -> bool {
    let Some(target_side) = normalize_trade_side(signal_stance) else {
        return false;
    };
    ord.get("side")
        .and_then(|v| v.as_str())
        .and_then(normalize_trade_side)
        == Some(target_side)
}

fn extract_propr_verified_fill_price(ord: &Value) -> Option<f64> {
    let status = ord
        .get("status")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let filled_qty = ord
        .get("filledQuantity")
        .or_else(|| ord.get("filledQty"))
        .or_else(|| ord.get("executedQty"))
        .or_else(|| ord.get("filled"))
        .and_then(parse_json_f64)
        .unwrap_or(0.0);
    let is_filled = matches!(status.as_str(), "filled" | "partially_filled") || filled_qty > 0.0;
    if !is_filled {
        return None;
    }
    ord.get("avgFillPrice")
        .or_else(|| ord.get("averageFillPrice"))
        .or_else(|| ord.get("filledPrice"))
        .or_else(|| ord.get("avgPrice"))
        .or_else(|| ord.get("price"))
        .and_then(parse_json_f64)
        .filter(|p| *p > 0.0)
}

async fn verify_propr_fill(
    state: &Arc<AppState>,
    signal_symbol: &str,
    signal_stance: &str,
    venue_order_id: &str,
) -> Result<(f64, String, String), String> {
    let (creds_opt, _) = load_propr_credentials(state);
    let Some(creds) = creds_opt else {
        return Err("Propr credentials are not configured; cannot verify fill".to_string());
    };

    let mut account_ids: Vec<String> = Vec::new();
    if let Some(cache) = state.propr_cache.lock().clone() {
        if let Some(sel) = cache["selectedAccountId"]
            .as_str()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            account_ids.push(sel.to_string());
        }
        if let Some(arr) = cache["accounts"].as_array() {
            for item in arr {
                if let Some(aid) = item["accountId"]
                    .as_str()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                {
                    if !account_ids.iter().any(|x| x == aid) {
                        account_ids.push(aid.to_string());
                    }
                }
            }
        }
    }

    if account_ids.is_empty() {
        let (funded_res, challenge_res) = tokio::join!(
            propr_request(state, "GET", "/book-account-issuances?limit=50", &creds, None),
            propr_request(state, "GET", "/challenge-attempts?limit=50", &creds, None),
        );
        for res in [funded_res, challenge_res].into_iter().flatten() {
            if let Some(arr) = res["data"].as_array() {
                for item in arr {
                    let aid = item["accountId"]
                        .as_str()
                        .or_else(|| item["account"]["accountId"].as_str())
                        .map(str::trim)
                        .filter(|s| !s.is_empty());
                    if let Some(id) = aid {
                        if !account_ids.iter().any(|x| x == id) {
                            account_ids.push(id.to_string());
                        }
                    }
                }
            }
        }
    }

    if account_ids.is_empty() {
        return Err("No Propr accounts available to verify order fill".to_string());
    }

    for aid in account_ids.into_iter().take(MAX_PROPR_ACCOUNTS_TO_SCAN) {
        let path = format!("/accounts/{}/orders?limit=100", encode_uri_component(&aid));
        let Ok(res) = propr_request(state, "GET", &path, &creds, None).await else {
            continue;
        };
        let orders = res["data"]
            .as_array()
            .or_else(|| res.as_array())
            .cloned()
            .unwrap_or_default();
        for ord in orders {
            let matches_id = ["orderId", "id", "intentId"].iter().any(|k| {
                ord.get(*k)
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    == Some(venue_order_id)
            });
            if !matches_id {
                continue;
            }
            if !propr_order_matches_symbol(&ord, signal_symbol) {
                return Err(format!(
                    "Propr order '{venue_order_id}' symbol is missing or does not match signal symbol {signal_symbol}"
                ));
            }
            if !propr_order_matches_side(&ord, signal_stance) {
                return Err(format!(
                    "Propr order '{venue_order_id}' side is missing or does not match signal side {signal_stance}"
                ));
            }
            if let Some(px) = extract_propr_verified_fill_price(&ord) {
                let order = ord["orderId"].as_str().unwrap_or(venue_order_id);
                return Ok((px, aid, order.to_owned()));
            }
            return Err(format!(
                "Propr order '{venue_order_id}' is not confirmed filled with a fill price"
            ));
        }
    }

    Err(format!(
        "Propr order '{venue_order_id}' not found in Propr order history"
    ))
}

pub async fn get_desk_signals(
    State(state): State<Arc<AppState>>,
    Query(q): Query<ListSignalsQuery>,
) -> Response {
    let source = q
        .source
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .or_else(|| Some("all".to_string()));
    let filter = ListTrackedSignalsFilter {
        symbol: q.symbol,
        timeframe: q.timeframe,
        setup: q.setup,
        execution_model: q.execution_model,
        source,
        execution_source: q.execution_source,
        status_group: q.status_group,
        status: q.status,
        limit: q.limit,
        ..Default::default()
    };

    let st = Arc::clone(&state);
    let result = tokio::task::spawn_blocking(move || {
        let mut listed = list_tracked_signals(&st.main_db, &filter)?;
        let verified_ids = list_broker_verified_signal_ids(&st.main_db)?;
        for sig in &mut listed.signals {
            sig.verified_by_broker = verified_ids.contains(&sig.record.id);
        }
        let execution_split = get_signal_execution_breakdown(&st.main_db)?;
        Ok::<_, String>((listed, execution_split))
    })
    .await;

    match result {
        Ok(Ok((listed, execution_split))) => (
            StatusCode::OK,
            Json(json!({
                "success": true,
                "signals": listed.signals,
                "stats": listed.stats,
                "executionSplit": execution_split,
            })),
        )
            .into_response(),
        Ok(Err(err)) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": err })),
        )
            .into_response(),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": format!("Signal query task failed: {err}") })),
        )
            .into_response(),
    }
}

pub async fn get_desk_signal_by_id(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Response {
    let st = Arc::clone(&state);
    let id_c = id.clone();
    let result = tokio::task::spawn_blocking(move || {
        let Some(rec) = get_tracked_signal_by_id(&st.main_db, &id_c)? else {
            return Ok::<_, String>(None);
        };
        let events = list_signal_state_events(&st.main_db, &id_c)?;
        let term = is_terminal_status(&rec.status);
        let mut view = strip_raw_snapshot_for_view(decorate_tracked_signal(&rec, Some(term)));
        view.verified_by_broker = is_signal_execution_verified_in_events(&events);
        // Only expose the latest typed capture on detail. Keep raw bundles off list responses.
        let capture = crate::market::signal_snapshot::parse_snapshot_bundle(rec.snapshot_json.as_deref())
            .and_then(|mut bundle| bundle.captures.remove(&bundle.latest_milestone))
            .filter(|snapshot| snapshot.base_timeframe == rec.timeframe);
        Ok(Some((view, events, capture)))
    })
    .await;

    match result {
        Ok(Ok(Some((signal, events, capture)))) => (
            StatusCode::OK,
            Json(json!({
                "success": true,
                "signal": signal,
                "events": events,
                "snapshot": capture,
            })),
        )
            .into_response(),
        Ok(Ok(None)) => (
            StatusCode::NOT_FOUND,
            Json(json!({ "success": false, "error": "Signal not found" })),
        )
            .into_response(),
        Ok(Err(err)) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": err })),
        )
            .into_response(),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": format!("Signal lookup task failed: {err}") })),
        )
            .into_response(),
    }
}

pub async fn post_link_signal_execution(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
    Json(body): Json<LinkExecutionBody>,
) -> Response {
    let now_ms = chrono::Utc::now().timestamp_millis();
    let norm_src = body.execution_source.trim().to_ascii_lowercase();
    let norm_order_id = body.execution_venue_order_id.trim().to_string();
    if norm_src != "mt5" && norm_src != "propr" {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({
                "success": false,
                "error": format!("Invalid execution_source '{}' (expected 'mt5' or 'propr')", body.execution_source)
            })),
        )
            .into_response();
    }
    if norm_order_id.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({
                "success": false,
                "error": "execution_venue_order_id must not be empty"
            })),
        )
            .into_response();
    }
    if !body.actual_fill_price.is_finite() || body.actual_fill_price <= 0.0 {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({
                "success": false,
                "error": "actual_fill_price must be a finite positive number"
            })),
        )
            .into_response();
    }
    if let Some(div) = body.source_divergence_bps {
        if !div.is_finite() {
            return (
                StatusCode::BAD_REQUEST,
                Json(json!({
                    "success": false,
                    "error": "source_divergence_bps must be finite"
                })),
            )
                .into_response();
        }
    }

    let st_lookup = Arc::clone(&state);
    let id_lookup = id.clone();
    let target_signal =
        match tokio::task::spawn_blocking(move || get_tracked_signal_by_id(&st_lookup.main_db, &id_lookup)).await {
            Ok(Ok(Some(rec))) => rec,
            Ok(Ok(None)) => {
                return (
                    StatusCode::NOT_FOUND,
                    Json(json!({ "success": false, "error": "Signal not found" })),
                )
                    .into_response();
            }
            Ok(Err(err)) => {
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(json!({ "success": false, "error": err })),
                )
                    .into_response();
            }
            Err(err) => {
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(json!({ "success": false, "error": format!("Signal lookup task failed: {err}") })),
                )
                    .into_response();
            }
        };

    let should_verify = body.verify_broker.unwrap_or(true);
    let (actual_fill_price, mt5_ticket, canonical_order_id, verified_by_broker, account) =
        if should_verify {
            let verify_res = if norm_src == "mt5" {
                verify_mt5_fill(
                    &state,
                    &target_signal.symbol,
                    &target_signal.stance,
                    &norm_order_id,
                    body.mt5_ticket,
                )
                .map(|(px, ticket, account)| (px, Some(ticket), format!("MT5-{ticket}"), account))
            } else {
                verify_propr_fill(
                    &state,
                    &target_signal.symbol,
                    &target_signal.stance,
                    &norm_order_id,
                )
                .await
                .map(|(px, aid, order)| (px, None, order, Some(aid)))
            };
            match verify_res {
                Ok((px, ticket, canon_id, account)) => (px, ticket, canon_id, true, account),
                Err(reason) => {
                    return (
                        StatusCode::UNPROCESSABLE_ENTITY,
                        Json(json!({
                            "success": false,
                            "code": "BROKER_FILL_NOT_FOUND",
                            "error": reason,
                        })),
                    )
                        .into_response();
                }
            }
        } else {
            (
                body.actual_fill_price,
                body.mt5_ticket,
                norm_order_id.clone(),
                false,
                None,
            )
        };

    let input = LinkExecutionInput {
        execution_source: body.execution_source,
        execution_venue_order_id: canonical_order_id.clone(),
        actual_fill_price,
        mt5_ticket,
        source_divergence_bps: body.source_divergence_bps,
        verified_by_broker,
        now_ms,
    };

    let st = Arc::clone(&state);
    let id_c = id.clone();
    let result = tokio::task::spawn_blocking(move || {
        let signal = link_execution_for_account(&st.main_db, &id_c, &input, account.as_deref())?;
        let expected_verified =
            format!("{EXECUTION_LINKED_VERIFIED_PREFIX}{norm_src}:{canonical_order_id}");
        let expected_plain = format!("execution_linked:{norm_src}:{canonical_order_id}");
        let event = match list_signal_state_events(&st.main_db, &id_c) {
            Ok(events) => events.into_iter().rev().find(|e| {
                let r = e.reason.as_deref();
                r == Some(expected_verified.as_str()) || r == Some(expected_plain.as_str())
            }),
            Err(err) => {
                eprintln!(
                    "[desk_signals] post-commit event lookup failed for {id_c}: {err}"
                );
                None
            }
        };
        Ok::<_, String>((signal, event))
    })
    .await;

    match result {
        Ok(Ok((signal, event))) => {
            let verified = signal.verified_by_broker;
            (
                StatusCode::OK,
                Json(json!({
                    "success": true,
                    "signal": signal,
                    "event": event,
                    "verifiedByBroker": verified,
                })),
            )
                .into_response()
        }
        Ok(Err(err)) => {
            let status = if err.starts_with("CONFLICT:") {
                StatusCode::CONFLICT
            } else if err.contains("Signal not found") {
                StatusCode::NOT_FOUND
            } else if err.starts_with("Invalid execution_source")
                || err.starts_with("actual_fill_price")
                || err.starts_with("execution_venue_order_id")
                || err.starts_with("source_divergence_bps")
            {
                StatusCode::BAD_REQUEST
            } else {
                StatusCode::INTERNAL_SERVER_ERROR
            };
            (status, Json(json!({ "success": false, "error": err }))).into_response()
        }
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": format!("Link execution task failed: {err}") })),
        )
            .into_response(),
    }
}
