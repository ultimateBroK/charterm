use crate::http::guard::{forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::state::AppState;
use axum::extract::State;
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::json;
use std::path::Path;
use std::sync::atomic::Ordering;
use std::sync::Arc;

fn wal_file_bytes(path: &Path) -> u64 {
    std::fs::metadata(path).map(|m| m.len()).unwrap_or(0)
}

/// Constant-time process liveness check. Never touches SQLite locks or scans tables.
pub async fn healthz_handler(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let uptime_sec = state.started_at.elapsed().as_secs();
    (
        StatusCode::OK,
        Json(json!({
            "ok": true,
            "engine": "charterm_server",
            "uptimeSec": uptime_sec,
        })),
    )
}

/// Readiness probe: verifies server is not shutting down and both SQLite DBs respond to `SELECT 1`.
pub async fn readyz_handler(State(state): State<Arc<AppState>>) -> Response {
    let shutting_down = state.shutting_down.load(Ordering::SeqCst);
    let main_ok = !shutting_down && state.main_db.ping().is_ok();
    let candle_ok = !shutting_down && state.candle_db.ping().is_ok();
    let ready = !shutting_down && main_ok && candle_ok;
    let status = if ready {
        StatusCode::OK
    } else {
        StatusCode::SERVICE_UNAVAILABLE
    };
    (
        status,
        Json(json!({
            "ok": ready,
            "ready": ready,
            "shuttingDown": shutting_down,
            "mainDb": main_ok,
            "candleDb": candle_ok,
        })),
    )
        .into_response()
}

/// LAN-guarded detailed system health snapshot (zero full-table scans).
pub async fn system_health_handler(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some(
            "Truy cập bị từ chối: Cần localhost hoặc LAN PIN để xem trạng thái hệ thống.",
        ));
    }

    let shutting_down = state.shutting_down.load(Ordering::SeqCst);
    let main_ok = state.main_db.ping().is_ok();
    let candle_ok = state.candle_db.ping().is_ok();
    let mt5_snap = state.mt5_worker.latest_snapshot();
    let data_dir = state.data_dir();
    let latency = state.metrics.latency_percentiles();

    (
        StatusCode::OK,
        Json(json!({
            "ok": !shutting_down && main_ok && candle_ok,
            "engine": "charterm_server",
            "uptimeSec": state.started_at.elapsed().as_secs(),
            "shuttingDown": shutting_down,
            "databases": {
                "main": {
                    "ok": main_ok,
                    "walBytes": wal_file_bytes(&data_dir.join("charterm.sqlite-wal")),
                },
                "candle": {
                    "ok": candle_ok,
                    "walBytes": wal_file_bytes(&data_dir.join("market-history.sqlite-wal")),
                },
            },
            "mt5": {
                "connected": mt5_snap.connected,
                "endpoint": mt5_snap.endpoint,
                "lastChecked": mt5_snap.last_checked,
                "lastError": mt5_snap.last_error,
            },
            "sseActiveConnections": state.metrics.sse_active_connections.load(Ordering::Relaxed),
            "httpRequestsTotal": state.metrics.http_requests_total.load(Ordering::Relaxed),
            "httpErrors5xxTotal": state.metrics.http_errors_5xx_total.load(Ordering::Relaxed),
            "latency": latency,
        })),
    )
        .into_response()
}

/// LAN-guarded Prometheus text exposition endpoint.
pub async fn metrics_handler(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some(
            "Truy cập bị từ chối: Cần localhost hoặc LAN PIN để xem metrics.",
        ));
    }

    let body = state.metrics.render_prometheus();
    let mut res = (StatusCode::OK, body).into_response();
    res.headers_mut().insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("text/plain; version=0.0.4; charset=utf-8"),
    );
    res
}

#[cfg(test)]
mod tests {
    use crate::build_router;
    use crate::db::candle_db::CandleDb;
    use crate::db::main_db::MainDb;
    use crate::state::AppState;
    use std::path::Path;
    use std::sync::atomic::Ordering;
    use std::sync::Arc;
    use tokio::net::TcpListener;

    fn test_state() -> Arc<AppState> {
        let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let tmp = std::env::temp_dir();
        Arc::new(AppState::for_test(
            MainDb::open_in_memory(&drizzle).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            tmp.clone(),
            tmp.clone(),
            tmp,
        ))
    }

    #[tokio::test]
    async fn healthz_stays_200_while_readyz_returns_503_during_shutdown() {
        let state = test_state();
        let app = build_router(state.clone());
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
        let client = reqwest::Client::builder().no_proxy().build().unwrap();

        let r1 = client
            .get(format!("http://{addr}/healthz"))
            .send()
            .await
            .unwrap();
        assert_eq!(r1.status(), reqwest::StatusCode::OK);
        assert!(r1.headers().contains_key("x-request-id"));

        let r2 = client
            .get(format!("http://{addr}/readyz"))
            .send()
            .await
            .unwrap();
        assert_eq!(r2.status(), reqwest::StatusCode::OK);

        state.shutting_down.store(true, Ordering::SeqCst);

        let r3 = client
            .get(format!("http://{addr}/healthz"))
            .send()
            .await
            .unwrap();
        assert_eq!(r3.status(), reqwest::StatusCode::OK);

        let r4 = client
            .get(format!("http://{addr}/readyz"))
            .send()
            .await
            .unwrap();
        assert_eq!(r4.status(), reqwest::StatusCode::SERVICE_UNAVAILABLE);
    }

    #[tokio::test]
    async fn metrics_and_system_health_block_remote_without_pin() {
        let state = test_state();
        let remote: std::net::SocketAddr = "203.0.113.10:55555".parse().unwrap();
        let app = axum::Router::new()
            .route("/metrics", axum::routing::get(super::metrics_handler))
            .route(
                "/api/system/health",
                axum::routing::get(super::system_health_handler),
            )
            .layer(axum::middleware::from_fn_with_state(
                state.clone(),
                crate::http::policy::enforce_route_policy,
            ))
            .layer(axum::middleware::from_fn(
                move |mut req: axum::extract::Request, next: axum::middleware::Next| async move {
                    req.extensions_mut()
                        .insert(axum::extract::ConnectInfo(remote));
                    next.run(req).await
                },
            ))
            .with_state(state);

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
        let client = reqwest::Client::builder().no_proxy().build().unwrap();

        for path in ["/metrics", "/api/system/health"] {
            let res = client
                .get(format!("http://{addr}{path}"))
                .send()
                .await
                .unwrap();
            assert_eq!(
                res.status(),
                reqwest::StatusCode::FORBIDDEN,
                "expected 403 for remote {path}"
            );
        }
    }
}
