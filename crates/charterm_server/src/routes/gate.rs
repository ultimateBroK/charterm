use crate::db::gate_repo::{list_gate_equity_snapshots, record_gate_equity_snapshot};
use crate::gate::{
    fetch_gate_account_snapshot, format_gate_account_telegram_message, gate_signed_get,
    get_gate_config_status, load_gate_credentials, save_gate_credentials, GateCredentials,
};
use crate::http::guard::{api_error, forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::state::AppState;
use crate::telegram::{resolve_telegram_route_params, send_telegram_message_to_all};
use axum::body::Bytes;
use axum::extract::{Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::{json, Value};
use std::sync::Arc;

#[derive(Debug, Deserialize)]
pub struct GateAccountQuery {
    pub refresh: Option<String>,
    pub range: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct GateHistoryQuery {
    pub range: Option<String>,
    pub uid: Option<i64>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GateConfigPostBody {
    pub api_key: String,
    pub api_secret: String,
    pub test_connection: Option<bool>,
}

pub async fn get_gate_account(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    Query(q): Query<GateAccountQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Truy cập tài khoản Gate yêu cầu localhost hoặc LAN PIN."));
    }
    let config = get_gate_config_status(&state);
    let (creds_opt, _) = load_gate_credentials(&state);
    let Some(creds) = creds_opt else {
        return Json(json!({
            "ok": true,
            "configured": false,
            "config": config,
            "snapshot": null,
            "history": [],
            "fx": null,
            "stale": false
        }))
        .into_response();
    };

    let force_refresh = matches!(q.refresh.as_deref(), Some("1") | Some("true"));
    let range = q.range.unwrap_or_else(|| "30d".into());
    let (snapshot, fx) = match fetch_gate_account_snapshot(&state, &creds, force_refresh).await {
        Ok(v) => v,
        Err(e) => return api_error(StatusCode::BAD_GATEWAY, "GATE_UPSTREAM", &e),
    };

    let st_db = Arc::clone(&state);
    let snap_c = snapshot.clone();
    let uid = snapshot.account_uid;
    let range_c = range.clone();
    let history = tokio::task::spawn_blocking(move || {
        if !snap_c.stale && snap_c.total_balance_usdt.is_some() && snap_c.account_uid > 0 {
            let _ = record_gate_equity_snapshot(&st_db.main_db, &snap_c);
        }
        list_gate_equity_snapshots(&st_db.main_db, uid, &range_c).unwrap_or_default()
    })
    .await
    .unwrap_or_default();

    Json(json!({
        "ok": true,
        "configured": true,
        "config": config,
        "snapshot": snapshot,
        "history": history,
        "fx": fx,
        "stale": snapshot.stale
    }))
    .into_response()
}

pub async fn get_gate_config(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Truy cập cấu hình Gate yêu cầu localhost hoặc LAN PIN."));
    }
    let status = get_gate_config_status(&state);
    Json(json!({ "ok": true, "data": status, "configured": status.configured, "source": status.source, "apiKeyPreview": status.api_key_preview, "hasSecret": status.has_secret, "updatedAt": status.updated_at })).into_response()
}

pub async fn post_gate_config(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Lưu cấu hình Gate yêu cầu localhost hoặc LAN PIN."));
    }
    let Ok(body) = serde_json::from_slice::<GateConfigPostBody>(&raw_body) else {
        return api_error(StatusCode::BAD_REQUEST, "INVALID_BODY", "Invalid JSON config payload");
    };
    let key = body.api_key.trim().to_string();
    let sec = body.api_secret.trim().to_string();
    if key.len() < 8 || sec.len() < 8 {
        return api_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "API Key và API Secret tối thiểu 8 ký tự.",
        );
    }

    let test_conn = body.test_connection.unwrap_or(true);
    if test_conn {
        let creds = GateCredentials {
            api_key: key.clone(),
            api_secret: sec.clone(),
            updated_at: None,
        };
        if let Err(err) = gate_signed_get(&state, "/wallet/total_balance", "currency=USDT", &creds).await {
            return api_error(
                StatusCode::BAD_REQUEST,
                "GATE_AUTH_FAILED",
                &format!("Gate từ chối xác thực ({} {}): {}", err.status, err.label, err.message),
            );
        }
    }

    let st = Arc::clone(&state);
    match tokio::task::spawn_blocking(move || save_gate_credentials(&st, &key, &sec)).await {
        Ok(Ok(status)) => Json(json!({
            "ok": true,
            "configured": status.configured,
            "source": status.source,
            "apiKeyPreview": status.api_key_preview,
            "hasSecret": status.has_secret,
            "updatedAt": status.updated_at,
            "verified": test_conn
        }))
        .into_response(),
        Ok(Err(e)) => api_error(StatusCode::BAD_REQUEST, "SAVE_FAILED", &e),
        Err(e) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "TASK_ERR", &e.to_string()),
    }
}

pub async fn get_gate_history(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    Query(q): Query<GateHistoryQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Truy cập lịch sử Gate yêu cầu localhost hoặc LAN PIN."));
    }
    let range = q.range.unwrap_or_else(|| "30d".into());
    let uid = q.uid.unwrap_or(0).max(0);
    let points = tokio::task::spawn_blocking(move || {
        list_gate_equity_snapshots(&state.main_db, uid, &range).unwrap_or_default()
    })
    .await
    .unwrap_or_default();
    Json(json!({ "ok": true, "points": points })).into_response()
}

pub async fn post_gate_telegram_report(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Thao tác Telegram yêu cầu localhost hoặc LAN PIN."));
    }
    let body: Value = if raw_body.is_empty() {
        json!({})
    } else {
        serde_json::from_slice(&raw_body).unwrap_or_else(|_| json!({}))
    };
    let (config, chat_ids) = match resolve_telegram_route_params(&state, &body) {
        Ok(v) => v,
        Err(r) => return r,
    };
    let (creds_opt, _) = load_gate_credentials(&state);
    let Some(creds) = creds_opt else {
        return api_error(
            StatusCode::BAD_REQUEST,
            "GATE_NOT_CONFIGURED",
            "Chưa cấu hình API Key Gate.io.",
        );
    };
    let (snapshot, fx) = match fetch_gate_account_snapshot(&state, &creds, false).await {
        Ok(v) => v,
        Err(e) => return api_error(StatusCode::BAD_GATEWAY, "GATE_UPSTREAM", &e),
    };
    let lang = if config.language.as_deref() == Some("en") { "en" } else { "vi" };
    let msg = format_gate_account_telegram_message(&snapshot, &fx, lang);
    let res = send_telegram_message_to_all(&state, &config.bot_token, &chat_ids, &msg, None).await;
    if res.success {
        Json(json!({
            "ok": true,
            "success": true,
            "message": if lang == "vi" {
                format!("Đã gửi báo cáo tài chính Gate.io tới {} kênh Telegram.", chat_ids.len())
            } else {
                format!("Gate.io financial report sent to {} Telegram channel(s).", chat_ids.len())
            }
        }))
        .into_response()
    } else {
        let err = if res.errors.is_empty() {
            "Failed to send Telegram report".into()
        } else {
            res.errors.join("; ")
        };
        api_error(StatusCode::INTERNAL_SERVER_ERROR, "TELEGRAM_SEND_FAILED", &err)
    }
}
