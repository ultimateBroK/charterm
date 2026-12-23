use crate::http::guard::{
    api_error, forbidden_response, unauthorized_response, verify_lan_access_req,
    verify_webhook_secret_req,
};
use crate::state::AppState;
use axum::body::Body;
use axum::extract::{ConnectInfo, Request, State};
use axum::http::{Method, StatusCode};
use axum::middleware::Next;
use axum::response::Response;
use futures_util::StreamExt;
use std::net::SocketAddr;
use std::sync::Arc;
use tokio::sync::{OwnedSemaphorePermit, Semaphore};

const DEFAULT_MAX_CONCURRENT_COMPUTE: usize = 4;
const DEFAULT_MAX_CONCURRENT_READ: usize = 6;
const DEFAULT_MAX_CONCURRENT_WEBHOOK: usize = 8;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RouteTier {
    PublicStatic,
    MarketData,
    ExpensiveCompute,
    AccountRead,
    OrderWrite,
    Webhook,
}

pub struct RoutePolicy {
    pub expensive_sem: Arc<Semaphore>,
    pub expensive_read_sem: Arc<Semaphore>,
    pub webhook_sem: Arc<Semaphore>,
}

fn parse_limit_env(name: &str, default_val: usize) -> usize {
    std::env::var(name)
        .ok()
        .and_then(|v| v.trim().parse::<usize>().ok())
        .filter(|&n| n >= 1)
        .unwrap_or(default_val)
}

fn allow_lan_market_data() -> bool {
    std::env::var("CHARTERM_ALLOW_LAN_MARKET_DATA")
        .ok()
        .is_some_and(|v| v.trim() == "1")
}

impl Default for RoutePolicy {
    fn default() -> Self {
        Self::from_env()
    }
}

impl RoutePolicy {
    pub fn from_env() -> Self {
        Self::with_limits(
            parse_limit_env(
                "CHARTERM_MAX_CONCURRENT_COMPUTE",
                DEFAULT_MAX_CONCURRENT_COMPUTE,
            ),
            DEFAULT_MAX_CONCURRENT_READ,
            DEFAULT_MAX_CONCURRENT_WEBHOOK,
        )
    }

    pub fn with_limits(expensive_compute: usize, expensive_read: usize, webhook: usize) -> Self {
        Self {
            expensive_sem: Arc::new(Semaphore::new(expensive_compute.max(1))),
            expensive_read_sem: Arc::new(Semaphore::new(expensive_read.max(1))),
            webhook_sem: Arc::new(Semaphore::new(webhook.max(1))),
        }
    }
}

/// Classifies every route into an auth and concurrency policy tier.
/// Unknown `/api/*` paths fail closed (`AccountRead` for safe reads, `OrderWrite` otherwise).
pub fn classify_route(method: &Method, path: &str) -> RouteTier {
    let p = if path.len() > 1 {
        path.trim_end_matches('/')
    } else {
        path
    };
    let is_read = matches!(*method, Method::GET | Method::HEAD);

    if p == "/healthz" || p == "/readyz" {
        return RouteTier::PublicStatic;
    }
    if p == "/metrics" || p == "/api/system/health" {
        return RouteTier::AccountRead;
    }
    if p.starts_with("/assets/") || !p.starts_with("/api/") {
        return RouteTier::PublicStatic;
    }

    match p {
        // Webhook endpoint (secret-authenticated, concurrency-capped)
        "/api/mt5/webhook" => RouteTier::Webhook,

        // Expensive compute endpoints (AI, TTS, backtest, live PA signal, quant scan, interpret)
        "/api/chat"
        | "/api/audio/tts"
        | "/api/desk/interpret"
        | "/api/desk/smc-quant"
        | "/api/desk/price-action-signal"
        | "/api/desk/price-action-backtest" => RouteTier::ExpensiveCompute,

        // Market data & public-on-LAN-flag read endpoints
        "/api/desk/series"
        | "/api/desk/session"
        | "/api/desk/market-schedule"
        | "/api/desk/calendar"
        | "/api/desk/symbols"
        | "/api/desk/watchlist"
        | "/api/desk/correlation"
        | "/api/desk/smc"
        | "/api/desk/orb"
        | "/api/desk/candle-stream"
        | "/api/models" => RouteTier::MarketData,

        // Mixed read/write endpoints
        "/api/desk/prefs" | "/api/desk/orb/signals" => {
            if is_read {
                RouteTier::MarketData
            } else {
                RouteTier::OrderWrite
            }
        }
        p if p == "/api/desk/signals" || p.starts_with("/api/desk/signals/") => {
            if is_read {
                RouteTier::AccountRead
            } else {
                RouteTier::OrderWrite
            }
        }
        "/api/storage"
        | "/api/desk/cache"
        | "/api/mt5/config"
        | "/api/mt5/risk-guard"
        | "/api/mt5/shadow-counterfactuals"
        | "/api/gate/config"
        | "/api/propr/config"
        | "/api/propr/margin-config"
        | "/api/propr/safety" => {
            if is_read {
                RouteTier::AccountRead
            } else {
                RouteTier::OrderWrite
            }
        }

        // Account & trade telemetry reads (incl. POST trade-chart render query)
        "/api/mt5/account"
        | "/api/mt5/price"
        | "/api/mt5/events"
        | "/api/mt5/strategy-fingerprint"
        | "/api/mt5/trade-chart"
        | "/api/gate/account"
        | "/api/gate/history"
        | "/api/propr/account"
        | "/api/propr/stream" => RouteTier::AccountRead,

        // Order placement & outbound notification actions
        "/api/propr/orders"
        | "/api/telegram/test"
        | "/api/telegram/test-chart"
        | "/api/telegram/send-positions"
        | "/api/telegram/send-direct-positions"
        | "/api/telegram/send-position-charts"
        | "/api/telegram/send-account-growth"
        | "/api/gate/telegram-report" => RouteTier::OrderWrite,

        // Fail closed for any unclassified /api/* route
        _ => {
            if is_read {
                RouteTier::AccountRead
            } else {
                RouteTier::OrderWrite
            }
        }
    }
}

fn attach_permit_to_response(resp: Response, permit: OwnedSemaphorePermit) -> Response {
    let (parts, body) = resp.into_parts();
    let stream = futures_util::stream::unfold(
        (body.into_data_stream(), Some(permit)),
        |(mut inner, mut permit)| async move {
            match inner.next().await {
                Some(Ok(chunk)) => Some((Ok(chunk), (inner, permit))),
                Some(Err(err)) => {
                    permit.take();
                    Some((Err(err), (inner, permit)))
                }
                None => {
                    permit.take();
                    None
                }
            }
        },
    );
    Response::from_parts(parts, Body::from_stream(stream))
}

pub async fn enforce_route_policy(
    State(state): State<Arc<AppState>>,
    req: Request,
    next: Next,
) -> Response {
    let tier = classify_route(req.method(), req.uri().path());
    let peer_ip = req
        .extensions()
        .get::<ConnectInfo<SocketAddr>>()
        .map(|ci| ci.0.ip());

    match tier {
        RouteTier::PublicStatic => next.run(req).await,
        RouteTier::MarketData => {
            let auth = verify_lan_access_req(req.headers(), peer_ip);
            if !auth.authorized && !allow_lan_market_data() {
                return forbidden_response(auth.reason.as_deref());
            }
            next.run(req).await
        }
        RouteTier::ExpensiveCompute => {
            let auth = verify_lan_access_req(req.headers(), peer_ip);
            if !auth.authorized {
                return forbidden_response(auth.reason.as_deref());
            }
            let permit = match state.policy.expensive_sem.clone().try_acquire_owned() {
                Ok(permit) => permit,
                Err(_) => {
                    return api_error(
                        StatusCode::TOO_MANY_REQUESTS,
                        "RATE_LIMITED",
                        "Too many concurrent compute requests",
                    );
                }
            };
            let resp = next.run(req).await;
            attach_permit_to_response(resp, permit)
        }
        RouteTier::AccountRead | RouteTier::OrderWrite => {
            let auth = verify_lan_access_req(req.headers(), peer_ip);
            if !auth.authorized {
                return forbidden_response(auth.reason.as_deref());
            }
            next.run(req).await
        }
        RouteTier::Webhook => {
            if !verify_webhook_secret_req(req.headers(), peer_ip) {
                return unauthorized_response(Some("Invalid webhook secret or unauthorized request."));
            }
            let _permit = match state.policy.webhook_sem.clone().try_acquire_owned() {
                Ok(permit) => permit,
                Err(_) => {
                    return api_error(
                        StatusCode::TOO_MANY_REQUESTS,
                        "RATE_LIMITED",
                        "Too many concurrent webhook requests",
                    );
                }
            };
            next.run(req).await
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::build_router;
    use crate::db::candle_db::CandleDb;
    use crate::db::main_db::MainDb;
    use crate::state::AppState;
    use axum::extract::ConnectInfo;
    use axum::http::{header, Method, Request, StatusCode};
    use axum::routing::get;
    use axum::Router;
    use std::net::SocketAddr;
    use std::path::Path;
    use std::sync::Arc;
    use tokio::net::TcpListener;

    fn test_state() -> Arc<AppState> {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        Arc::new(AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            std::env::temp_dir(),
            std::env::temp_dir(),
            std::env::temp_dir(),
        ))
    }

    async fn spawn_router(router: Router) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            axum::serve(
                listener,
                router.into_make_service_with_connect_info::<SocketAddr>(),
            )
            .await
            .unwrap();
        });
        format!("http://{}", addr)
    }

    #[test]
    fn test_classify_route_matrix() {
        assert_eq!(classify_route(&Method::GET, "/healthz"), RouteTier::PublicStatic);
        assert_eq!(
            classify_route(&Method::GET, "/assets/app.js"),
            RouteTier::PublicStatic
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/series"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/session"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/market-schedule"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/calendar"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/symbols"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/watchlist"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/correlation"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/smc"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/orb"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/orb/signals"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/candle-stream"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/prefs"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/models"),
            RouteTier::MarketData
        );
        assert_eq!(
            classify_route(&Method::GET, "/readyz"),
            RouteTier::PublicStatic
        );
        assert_eq!(
            classify_route(&Method::GET, "/metrics"),
            RouteTier::AccountRead
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/system/health"),
            RouteTier::AccountRead
        );

        assert_eq!(
            classify_route(&Method::POST, "/api/chat"),
            RouteTier::ExpensiveCompute
        );
        assert_eq!(
            classify_route(&Method::POST, "/api/audio/tts"),
            RouteTier::ExpensiveCompute
        );
        assert_eq!(
            classify_route(&Method::POST, "/api/desk/interpret"),
            RouteTier::ExpensiveCompute
        );
        assert_eq!(
            classify_route(&Method::POST, "/api/desk/smc-quant"),
            RouteTier::ExpensiveCompute
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/price-action-signal"),
            RouteTier::ExpensiveCompute
        );
        assert_eq!(
            classify_route(&Method::POST, "/api/desk/price-action-backtest"),
            RouteTier::ExpensiveCompute
        );

        assert_eq!(
            classify_route(&Method::GET, "/api/mt5/account"),
            RouteTier::AccountRead
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/mt5/trade-chart"),
            RouteTier::AccountRead
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/gate/history"),
            RouteTier::AccountRead
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/mt5/price"),
            RouteTier::AccountRead
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/propr/stream"),
            RouteTier::AccountRead
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/propr/safety"),
            RouteTier::AccountRead
        );
        assert_eq!(
            classify_route(&Method::HEAD, "/api/propr/safety"),
            RouteTier::AccountRead
        );
        assert_eq!(
            classify_route(&Method::PUT, "/api/propr/safety"),
            RouteTier::OrderWrite
        );

        assert_eq!(
            classify_route(&Method::POST, "/api/propr/orders"),
            RouteTier::OrderWrite
        );
        assert_eq!(
            classify_route(&Method::PUT, "/api/propr/orders"),
            RouteTier::OrderWrite
        );
        assert_eq!(
            classify_route(&Method::DELETE, "/api/propr/orders"),
            RouteTier::OrderWrite
        );
        assert_eq!(
            classify_route(&Method::POST, "/api/telegram/test"),
            RouteTier::OrderWrite
        );

        assert_eq!(
            classify_route(&Method::POST, "/api/mt5/webhook"),
            RouteTier::Webhook
        );
        // Unknown /api/* routes fail closed
        assert_eq!(
            classify_route(&Method::GET, "/api/unknown-future"),
            RouteTier::AccountRead
        );
        assert_eq!(
            classify_route(&Method::POST, "/api/unknown-future"),
            RouteTier::OrderWrite
        );
        // Trailing slash cannot bypass classification
        assert_eq!(
            classify_route(&Method::GET, "/api/mt5/account/"),
            RouteTier::AccountRead
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/signals"),
            RouteTier::AccountRead
        );
        assert_eq!(
            classify_route(&Method::GET, "/api/desk/signals/sig_123"),
            RouteTier::AccountRead
        );
        assert_eq!(
            classify_route(&Method::POST, "/api/desk/signals/sig_123/link-execution"),
            RouteTier::OrderWrite
        );
    }

    #[tokio::test]
    async fn test_non_loopback_without_pin_rejected_with_403() {
        let state = test_state();
        let base = spawn_router(build_router(state)).await;
        let client = reqwest::Client::builder().no_proxy().build().unwrap();

        let cases = [
            (Method::POST, "/api/chat"),
            (Method::POST, "/api/audio/tts"),
            (Method::POST, "/api/desk/interpret"),
            (Method::POST, "/api/desk/smc-quant"),
            (Method::GET, "/api/desk/price-action-signal"),
            (Method::POST, "/api/desk/price-action-backtest"),
            (Method::GET, "/api/mt5/account"),
            (Method::GET, "/api/mt5/trade-chart"),
            (Method::GET, "/api/gate/history"),
            (Method::POST, "/api/propr/orders"),
            (Method::PUT, "/api/propr/orders"),
            (Method::DELETE, "/api/propr/orders"),
            (Method::GET, "/api/desk/series"),
        ];

        for (method, path) in cases {
            let resp = client
                .request(method.clone(), format!("{base}{path}"))
                .header("x-forwarded-for", "203.0.113.10")
                .header(header::HOST, "remote.example.com")
                .send()
                .await
                .unwrap();
            assert_eq!(
                resp.status(),
                StatusCode::FORBIDDEN,
                "expected 403 for remote {method} {path}"
            );
        }

        // PublicStatic passes through even from non-loopback
        let health = client
            .get(format!("{base}/healthz"))
            .header("x-forwarded-for", "203.0.113.10")
            .header(header::HOST, "remote.example.com")
            .send()
            .await
            .unwrap();
        assert_eq!(health.status(), StatusCode::OK);

        // Non-loopback webhook without secret returns 401
        let wh = client
            .post(format!("{base}/api/mt5/webhook"))
            .header("x-forwarded-for", "203.0.113.10")
            .header(header::HOST, "remote.example.com")
            .send()
            .await
            .unwrap();
        assert_eq!(wh.status(), StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn test_expensive_compute_semaphore_returns_429_when_exhausted() {
        let state = test_state();
        let mut held = Vec::new();
        while let Ok(permit) = state.policy.expensive_sem.clone().try_acquire_owned() {
            held.push(permit);
        }
        assert_eq!(held.len(), 4);

        let base = spawn_router(build_router(state)).await;
        let client = reqwest::Client::builder().no_proxy().build().unwrap();
        let resp = client
            .get(format!("{base}/api/desk/price-action-signal"))
            .header(header::HOST, "localhost:3000")
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::TOO_MANY_REQUESTS);
        let body: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(body["code"], "RATE_LIMITED");
        drop(held);
    }

    #[tokio::test]
    async fn test_webhook_semaphore_returns_429_when_exhausted() {
        let state = test_state();
        let mut held = Vec::new();
        while let Ok(permit) = state.policy.webhook_sem.clone().try_acquire_owned() {
            held.push(permit);
        }
        assert_eq!(held.len(), 8);

        let base = spawn_router(build_router(state)).await;
        let client = reqwest::Client::builder().no_proxy().build().unwrap();
        let resp = client
            .post(format!("{base}/api/mt5/webhook"))
            .header(header::HOST, "localhost:3000")
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::TOO_MANY_REQUESTS);
        let body: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(body["code"], "RATE_LIMITED");
        drop(held);
    }

    #[tokio::test]
    async fn test_enforce_route_policy_blocks_spoofed_localhost_host_with_remote_connect_info() {
        let state = test_state();
        let router = Router::new()
            .route("/api/mt5/account", get(|| async { StatusCode::OK }))
            .route("/api/desk/series", get(|| async { StatusCode::OK }))
            .layer(axum::middleware::from_fn_with_state(
                state.clone(),
                enforce_route_policy,
            ))
            .layer(axum::middleware::from_fn(
                |mut req: Request<axum::body::Body>, next: axum::middleware::Next| async move {
                    req.extensions_mut()
                        .insert(ConnectInfo(SocketAddr::from(([192, 168, 1, 50], 54321))));
                    next.run(req).await
                },
            ))
            .with_state(state);

        let base = spawn_router(router).await;
        let client = reqwest::Client::builder().no_proxy().build().unwrap();
        let resp = client
            .get(format!("{base}/api/mt5/account"))
            .header(header::HOST, "localhost:3000")
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::FORBIDDEN);
    }

    #[tokio::test]
    async fn test_expensive_compute_permit_held_for_streaming_body_until_eof_and_disconnect() {
        use axum::routing::post;
        use tokio::sync::mpsc;
        use tokio_stream::wrappers::ReceiverStream;

        let state = test_state();
        let tx_slot = Arc::new(tokio::sync::Mutex::new(
            None::<mpsc::Sender<Result<axum::body::Bytes, std::convert::Infallible>>>,
        ));
        let tx_slot_handler = tx_slot.clone();

        let router = Router::new()
            .route(
                "/api/chat",
                post(move || {
                    let tx_slot = tx_slot_handler.clone();
                    async move {
                        let (tx, rx) = mpsc::channel(4);
                        tx.send(Ok(axum::body::Bytes::from_static(b"data: first\n\n")))
                            .await
                            .unwrap();
                        *tx_slot.lock().await = Some(tx);
                        Response::builder()
                            .status(StatusCode::OK)
                            .header(header::CONTENT_TYPE, "text/event-stream")
                            .body(Body::from_stream(ReceiverStream::new(rx)))
                            .unwrap()
                    }
                }),
            )
            .layer(axum::middleware::from_fn_with_state(
                state.clone(),
                enforce_route_policy,
            ))
            .with_state(state.clone());

        let base = spawn_router(router).await;
        let client = reqwest::Client::builder().no_proxy().build().unwrap();

        // Case 1: permit stays held after headers & first chunk arrive, then releases on EOF.
        let mut resp1 = client
            .post(format!("{base}/api/chat"))
            .header(header::HOST, "localhost:3000")
            .send()
            .await
            .unwrap();
        assert_eq!(resp1.status(), StatusCode::OK);
        let first = resp1.chunk().await.unwrap().unwrap();
        assert_eq!(&first[..], b"data: first\n\n");
        assert_eq!(
            state.policy.expensive_sem.available_permits(),
            3,
            "permit must stay held while streaming body is still open"
        );

        let tx1 = tx_slot.lock().await.take().unwrap();
        tx1.send(Ok(axum::body::Bytes::from_static(b"data: [DONE]\n\n")))
            .await
            .unwrap();
        drop(tx1);
        let second = resp1.chunk().await.unwrap().unwrap();
        assert_eq!(&second[..], b"data: [DONE]\n\n");
        assert!(resp1.chunk().await.unwrap().is_none());
        drop(resp1);
        tokio::time::timeout(std::time::Duration::from_secs(1), async {
            while state.policy.expensive_sem.available_permits() != 4 {
                tokio::time::sleep(std::time::Duration::from_millis(5)).await;
            }
        })
        .await
        .expect("permit must be released once streaming body reaches EOF");

        // Case 2: permit stays held while open, then releases when client drops mid-stream.
        let mut resp2 = client
            .post(format!("{base}/api/chat"))
            .header(header::HOST, "localhost:3000")
            .send()
            .await
            .unwrap();
        assert_eq!(resp2.status(), StatusCode::OK);
        let _ = resp2.chunk().await.unwrap().unwrap();
        assert_eq!(state.policy.expensive_sem.available_permits(), 3);

        let _tx2_kept_open = tx_slot.lock().await.take().unwrap();
        drop(resp2);
        tokio::time::timeout(std::time::Duration::from_secs(1), async {
            while state.policy.expensive_sem.available_permits() != 4 {
                tokio::time::sleep(std::time::Duration::from_millis(5)).await;
            }
        })
        .await
        .expect("permit must be released when client disconnects mid-stream");
    }
}
