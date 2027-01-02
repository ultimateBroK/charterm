use crate::http::guard::{forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::{json, Map, Value};
use std::sync::Arc;

const DEFAULT_KEY: &str = "mt5:risk-guard-config:default";

#[derive(Debug, Deserialize)]
pub struct RiskGuardQuery {
    pub login: Option<String>,
}

fn db_key_for_login(login: Option<&Value>) -> String {
    match login {
        Some(Value::String(s)) if !s.trim().is_empty() => {
            format!("mt5:risk-guard-config:{}", s.trim())
        }
        Some(Value::Number(n)) => format!("mt5:risk-guard-config:{}", n),
        _ => DEFAULT_KEY.to_string(),
    }
}

pub async fn get_mt5_risk_guard(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(q): Query<RiskGuardQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some(
            "Truy cập bị từ chối: Cần localhost hoặc LAN PIN để đọc cấu hình risk guard.",
        ));
    }
    let login_clean = q.login.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let key = login_clean
        .map(|l| format!("mt5:risk-guard-config:{l}"))
        .unwrap_or_else(|| DEFAULT_KEY.to_string());

    let mut raw = match state.main_db.kv_get(&key) {
        Ok(v) => v,
        Err(e) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "ok": false, "error": e })),
            )
                .into_response()
        }
    };

    if raw.is_none() && login_clean.is_some() {
        raw = state.main_db.kv_get(DEFAULT_KEY).ok().flatten();
    }

    let Some(json_str) = raw else {
        return Json(json!({ "ok": true, "config": Value::Null })).into_response();
    };

    match serde_json::from_str::<Value>(&json_str) {
        Ok(config) => Json(json!({ "ok": true, "config": config })).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "ok": false, "error": e.to_string() })),
        )
            .into_response(),
    }
}

pub async fn post_mt5_risk_guard(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(q): Query<RiskGuardQuery>,
    body_res: Result<Json<Value>, axum::extract::rejection::JsonRejection>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some(
            "Truy cập bị từ chối: Cần localhost hoặc LAN PIN để lưu cấu hình vào database.",
        ));
    }

    let Json(body) = match body_res {
        Ok(v) => v,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(json!({ "ok": false, "error": "Invalid payload" })),
            )
                .into_response()
        }
    };

    let Some(body_obj) = body.as_object() else {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "ok": false, "error": "Invalid payload" })),
        )
            .into_response();
    };

    let config_obj = body_obj
        .get("config")
        .and_then(|v| v.as_object())
        .unwrap_or(body_obj);

    let login_val = body_obj
        .get("login")
        .filter(|v| !v.is_null())
        .cloned()
        .or_else(|| config_obj.get("login").filter(|v| !v.is_null()).cloned())
        .or_else(|| {
            q.login
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(|s| Value::String(s.to_string()))
        });
    let key = db_key_for_login(login_val.as_ref());

    let mut clean_map = Map::new();
    for (k, v) in config_obj {
        if k != "config" {
            clean_map.insert(k.clone(), v.clone());
        }
    }

    let mut merged = Map::new();
    if let Ok(Some(existing_str)) = state.main_db.kv_get(&key) {
        if let Ok(Value::Object(existing_map)) = serde_json::from_str::<Value>(&existing_str) {
            for (k, v) in existing_map {
                if k != "config" {
                    merged.insert(k, v);
                }
            }
        }
    }

    for (k, v) in &clean_map {
        if v.is_null() {
            merged.remove(k);
        } else {
            merged.insert(k.clone(), v.clone());
        }
    }
    if let Some(lv) = &login_val {
        merged.insert("login".to_string(), lv.clone());
    }

    let merged_val = Value::Object(merged);
    let Ok(serialized) = serde_json::to_string(&merged_val) else {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "ok": false, "error": "Failed to serialize config" })),
        )
            .into_response();
    };
    let now_iso = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
    if let Err(e) = state.main_db.kv_set(&key, &serialized, &now_iso) {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "ok": false, "error": e })),
        )
            .into_response();
    }
    if login_val.is_some() {
        let _ = state.main_db.kv_set(DEFAULT_KEY, &serialized, &now_iso);
    }

    Json(json!({ "ok": true, "config": merged_val })).into_response()
}

#[cfg(test)]
mod tests {
    use crate::build_router;
    use crate::db::candle_db::CandleDb;
    use crate::db::main_db::MainDb;
    use crate::state::AppState;
    use axum::http::StatusCode;
    use serde_json::json;
    use std::path::Path;
    use std::sync::Arc;
    use tokio::net::TcpListener;

    async fn spawn_server() -> String {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let state = Arc::new(AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            std::env::temp_dir(),
            std::env::temp_dir(),
            std::env::temp_dir(),
        ));
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            axum::serve(listener, build_router(state)).await.unwrap();
        });
        format!("http://{}", addr)
    }

    #[tokio::test]
    async fn test_risk_guard_merge_null_clear_and_lan_guard() {
        let base = spawn_server().await;
        let client = reqwest::Client::builder().no_proxy().build().unwrap();

        let blocked = client
            .post(format!("{base}/api/mt5/risk-guard"))
            .header("x-forwarded-for", "8.8.8.8")
            .json(&json!({ "login": "1001", "profitTargetPercent": 8 }))
            .send()
            .await
            .unwrap();
        assert_eq!(blocked.status(), StatusCode::FORBIDDEN);

        let save_res = client
            .post(format!("{base}/api/mt5/risk-guard"))
            .json(&json!({
                "login": "1001",
                "profitTargetPercent": 8,
                "customProfitTargetAmount": 1200,
                "customProfitTargetPercent": 12
            }))
            .send()
            .await
            .unwrap();
        assert_eq!(save_res.status(), StatusCode::OK);

        // Sending null clears customProfitTargetAmount & customProfitTargetPercent
        let clear_res = client
            .post(format!("{base}/api/mt5/risk-guard"))
            .json(&json!({
                "login": "1001",
                "customProfitTargetAmount": null,
                "customProfitTargetPercent": null
            }))
            .send()
            .await
            .unwrap();
        assert_eq!(clear_res.status(), StatusCode::OK);

        let got: serde_json::Value = client
            .get(format!("{base}/api/mt5/risk-guard?login=1001"))
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        assert_eq!(got["ok"], true);
        assert_eq!(got["config"]["profitTargetPercent"], 8);
        assert!(got["config"].get("customProfitTargetAmount").is_none());
        assert!(got["config"].get("customProfitTargetPercent").is_none());
    }
}
