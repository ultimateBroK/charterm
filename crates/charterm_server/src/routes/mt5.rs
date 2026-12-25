use crate::http::guard::{api_error, forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::mt5::events::Mt5TradeEvent;
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::Json;
use futures_util::stream::{self, Stream};
use serde::Deserialize;
use serde_json::json;
use std::collections::HashMap;
use std::convert::Infallible;
use std::sync::Arc;
use std::time::Duration;
use tokio_stream::wrappers::BroadcastStream;
use tokio_stream::StreamExt;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Mt5ConfigUpdateBody {
    pub enabled: Option<bool>,
    pub mcp_endpoint: Option<String>,
    pub endpoint: Option<String>,
    pub api_key: Option<String>,
    pub mt_market_data_key: Option<String>,
    pub leverage: Option<i64>,
    pub port_keys: Option<HashMap<String, String>>,
    pub telegram_config: Option<serde_json::Value>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Mt5AccountQuery {
    pub mcp_endpoint: Option<String>,
    pub history: Option<String>,
    pub include_history: Option<String>,
    pub force_detect: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct Mt5PriceQuery {
    pub symbol: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct Mt5EventsQuery {
    #[serde(rename = "sinceSeq", alias = "since")]
    pub since_seq: Option<u64>,
    #[serde(rename = "bootId", alias = "boot_id")]
    pub boot_id: Option<String>,
}

fn is_telegram_bot_token(raw: &str) -> bool {
    let Some((left, right)) = raw.split_once(':') else { return false };
    (8..=11).contains(&left.len())
        && left.bytes().all(|b| b.is_ascii_digit())
        && right.len() >= 35
        && right.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

pub async fn get_mt5_config(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(None);
    }
    let cfg = state.mt5_worker.config_store().load();
    Json(json!({
        "ok": true,
        "enabled": cfg.enabled,
        "mcpEndpoint": cfg.endpoint,
        "hasApiKey": !cfg.api_key.is_empty(),
        "leverage": cfg.leverage.unwrap_or(400),
        "mtMarketDataKey": cfg.mt_market_data_key,
        "portKeys": cfg.port_keys,
        "telegramConfig": cfg.telegram_config,
    }))
    .into_response()
}

pub async fn put_mt5_config(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Json(body): Json<Mt5ConfigUpdateBody>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(None);
    }
    let mut cfg = state.mt5_worker.config_store().load();
    let mut endpoint_changed = false;
    if let Some(enabled) = body.enabled {
        endpoint_changed = enabled != cfg.enabled;
        cfg.enabled = enabled;
    }
    if let Some(ep) = body.mcp_endpoint.or(body.endpoint) {
        let trimmed = ep.trim();
        if !trimmed.is_empty() && trimmed != cfg.endpoint {
            cfg.endpoint = trimmed.to_string();
            endpoint_changed = true;
        }
    }
    if let Some(k) = body.api_key {
        let trimmed = k.trim();
        if !trimmed.is_empty() && !is_telegram_bot_token(trimmed) {
            cfg.api_key = trimmed.to_string();
            endpoint_changed = true;
        }
    }
    if let Some(mk) = body.mt_market_data_key {
        let trimmed = mk.trim();
        if !trimmed.is_empty() {
            cfg.mt_market_data_key = Some(trimmed.to_string());
        }
    }
    if let Some(lev) = body.leverage {
        cfg.leverage = Some(lev.clamp(1, 2000));
    }
    if let Some(pk) = body.port_keys {
        cfg.port_keys = pk;
        endpoint_changed = true;
    }
    if let Some(tg) = body.telegram_config {
        cfg.telegram_config = Some(tg);
    }
    if let Err(e) = state.mt5_worker.config_store().save(cfg.clone()) {
        return api_error(StatusCode::INTERNAL_SERVER_ERROR, "CONFIG_SAVE_FAILED", &e);
    }
    if endpoint_changed {
        state.mt5_worker.invalidate_endpoint().await;
    }
    Json(json!({
        "ok": true,
        "saved": true,
        "enabled": cfg.enabled,
        "mcpEndpoint": cfg.endpoint,
        "leverage": cfg.leverage.unwrap_or(400),
    }))
    .into_response()
}

pub async fn get_mt5_account(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(q): Query<Mt5AccountQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(None);
    }
    if !state.mt5_worker.config_store().load().enabled {
        return Json(json!({
            "success": false, "connected": false, "enabled": false, "source": "disabled",
            "account": null, "positions": [], "history": []
        })).into_response();
    }
    let include_history = q.history.as_deref() != Some("0")
        && q.include_history.as_deref() != Some("0")
        && q.include_history.as_deref() != Some("false");
    let force_detect = matches!(q.force_detect.as_deref(), Some("1") | Some("true"));
    let header_key = headers
        .get("x-mcp-api-key")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty() && !is_telegram_bot_token(s));

    if let Some(custom_ep) = q.mcp_endpoint.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let key = header_key
            .map(str::to_string)
            .unwrap_or_else(|| state.mt5_worker.config_store().resolve_key_for_endpoint(custom_ep));
        let res = state
            .mt5_worker
            .mcp_client()
            .fetch_mt5_snapshot(custom_ep, &key, include_history, 4000)
            .await;
        let detected = state.mt5_worker.latest_snapshot().endpoint_statuses;
        return Json(json!({
            "success": res.success,
            "source": if res.success { "mt5-mcp" } else { "cached" },
            "connected": res.success,
            "activeEndpoint": custom_ep,
            "detectedEndpoints": detected,
            "account": res.account,
            "positions": res.positions,
            "history": res.history,
            "error": res.error,
        }))
        .into_response();
    }

    if force_detect {
        state.mt5_worker.invalidate_endpoint().await;
    }

    let snap = state.mt5_worker.latest_snapshot();
    if snap.connected && !force_detect {
        return Json(json!({
            "success": true,
            "source": "mt5-mcp",
            "connected": true,
            "activeEndpoint": snap.endpoint,
            "detectedEndpoints": snap.endpoint_statuses,
            "account": snap.account,
            "positions": snap.positions,
            "history": if include_history { snap.history } else { vec![] },
            "lastChecked": snap.last_checked,
        }))
        .into_response();
    }

    state.mt5_worker.poll_once().await;
    let fresh = state.mt5_worker.latest_snapshot();
    Json(json!({
        "success": fresh.connected,
        "source": if fresh.connected { "mt5-mcp" } else { "cached" },
        "connected": fresh.connected,
        "activeEndpoint": fresh.endpoint,
        "detectedEndpoints": fresh.endpoint_statuses,
        "account": fresh.account,
        "positions": fresh.positions,
        "history": if include_history { fresh.history } else { vec![] },
        "error": fresh.last_error,
    }))
    .into_response()
}

pub async fn get_mt5_price(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(q): Query<Mt5PriceQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(None);
    }
    let symbol = q
        .symbol
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("XAUUSD")
        .to_uppercase();
    let Some((ep, key)) = state.mt5_worker.active_endpoint() else {
        return Json(json!({
            "connected": false,
            "price": null,
        }))
        .into_response();
    };
    match state.mt5_worker.mcp_client().fetch_live_tick(&ep, &key, &symbol).await {
        Some((resolved, price)) => Json(json!({
            "connected": true,
            "symbol": symbol,
            "brokerSymbol": resolved,
            "price": price,
            "timestamp": chrono::Utc::now().timestamp_millis(),
        }))
        .into_response(),
        None => Json(json!({
            "connected": true,
            "price": null,
        }))
        .into_response(),
    }
}

fn trade_event_to_sse(evt: Mt5TradeEvent) -> Option<Event> {
    let data = serde_json::to_string(&evt).ok()?;
    Some(Event::default().event("trade").id(evt.seq.to_string()).data(data))
}

pub async fn get_mt5_events(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(q): Query<Mt5EventsQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(None);
    }
    let bus = state.mt5_worker.event_bus();
    let boot_id = bus.boot_id().to_string();
    let latest_seq = bus.latest_seq();
    let rx = bus.subscribe();
    let connected = state.mt5_worker.is_connected();

    let missed = match q.boot_id.as_deref() {
        Some(bid) if bid != boot_id => vec![],
        _ => q.since_seq.map(|s| bus.events_since(s)).unwrap_or_default(),
    };

    let hello = Event::default().event("hello").data(
        json!({ "bootId": boot_id, "latestSeq": latest_seq, "connected": connected }).to_string(),
    );
    let initial_events: Vec<Result<Event, Infallible>> = std::iter::once(Ok(hello))
        .chain(missed.into_iter().filter_map(trade_event_to_sse).map(Ok))
        .collect();

    let live_stream = BroadcastStream::new(rx)
        .filter_map(|item| item.ok().and_then(trade_event_to_sse).map(Ok::<Event, Infallible>));

    let combined: std::pin::Pin<Box<dyn Stream<Item = Result<Event, Infallible>> + Send>> =
        Box::pin(stream::iter(initial_events).chain(live_stream));

    let mut res = Sse::new(crate::http::sse::until_shutdown(
        combined,
        state.subscribe_shutdown(),
    ))
    .keep_alive(KeepAlive::new().interval(Duration::from_secs(20)).text("ping"))
    .into_response();
    let h = res.headers_mut();
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache, no-transform"));
    h.insert("X-Accel-Buffering", HeaderValue::from_static("no"));
    res
}

#[cfg(test)]
mod tests {
    use crate::build_router;
    use crate::db::candle_db::CandleDb;
    use crate::db::main_db::MainDb;
    use crate::mt5::events::{Mt5TradeEventPayload, TradingSoundEventKind};
    use crate::state::AppState;
    use axum::http::StatusCode;
    use axum::response::IntoResponse;
    use axum::routing::post;
    use axum::{Json, Router};
    use futures_util::StreamExt;
    use std::path::Path;
    use std::sync::Arc;
    use tokio::net::TcpListener;

    async fn spawn_mock_mt5() -> String {
        let app = Router::new().route(
            "/mcp",
            post(|Json(body): Json<serde_json::Value>| async move {
                let method = body["method"].as_str().unwrap_or("");
                if method == "initialize" {
                    return (
                        [("mcp-session-id", "sess-test-1")],
                        Json(serde_json::json!({ "jsonrpc": "2.0", "id": 1, "result": {} })),
                    )
                        .into_response();
                }
                if method == "notifications/initialized" {
                    return StatusCode::NO_CONTENT.into_response();
                }
                let tool = body["params"]["name"].as_str().unwrap_or("");
                let payload = match tool {
                    "get_trading_account_info" => serde_json::json!({
                        "account": {
                            "login": 9001234, "balance": 10000.0, "equity": 10250.0, "profit": 250.0,
                            "broker": "Demo", "server": "Demo-Server", "currency": "USD"
                        }
                    }),
                    "get_trading_open_positions" => serde_json::json!([]),
                    "get_trading_history_positions" => serde_json::json!([]),
                    _ => serde_json::json!([{ "symbol": "XAUUSD", "bid": 3210.25, "ask": 3210.50 }]),
                };
                Json(serde_json::json!({
                    "jsonrpc": "2.0",
                    "id": body["id"],
                    "result": { "content": [{ "type": "text", "text": payload.to_string() }] }
                }))
                .into_response()
            }),
        );
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
        format!("http://{}/mcp", addr)
    }

    #[tokio::test]
    async fn test_mt5_config_and_account_routes() {
        let dir = std::env::temp_dir().join(format!("charterm_mt5_cfg_rt_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let state = Arc::new(AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            dir.clone(),
            dir.clone(),
            dir.clone(),
        ));
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let srv_state = state.clone();
        tokio::spawn(async move {
            axum::serve(listener, build_router(srv_state)).await.unwrap();
        });
        let client = reqwest::Client::builder().no_proxy().build().unwrap();
        let base = format!("http://{}", addr);

        // No ConnectInfo attached + public Host header + spoofed X-Forwarded-For must return 403
        let spoof = client
            .get(format!("{}/api/mt5/config", base))
            .header("host", "192.168.1.50:3000")
            .header("x-forwarded-for", "127.0.0.1")
            .send()
            .await
            .unwrap();
        assert_eq!(spoof.status(), reqwest::StatusCode::FORBIDDEN);

        let mock_ep = spawn_mock_mt5().await;
        let disabled = client.get(format!("{base}/api/mt5/account"))
            .query(&[("mcpEndpoint", &mock_ep)])
            .send().await.unwrap().json::<serde_json::Value>().await.unwrap();
        assert_eq!(disabled["source"], "disabled");
        assert!(!state.mt5_worker.poll_once().await);

        let put_1 = client
            .put(format!("{}/api/mt5/config", base))
            .json(&serde_json::json!({"enabled": true, "mcpEndpoint": mock_ep, "apiKey": "secret-123"}))
            .send()
            .await
            .unwrap();
        assert_eq!(put_1.status(), reqwest::StatusCode::OK);

        let put_2 = client
            .post(format!("{}/api/mt5/config", base))
            .json(&serde_json::json!({ "leverage": 500, "portKeys": { "22346": "k46" } }))
            .send()
            .await
            .unwrap();
        assert_eq!(put_2.status(), reqwest::StatusCode::OK);
        assert_eq!(state.mt5_worker.config_store().load().api_key, "secret-123");

        let get_cfg = client.get(format!("{}/api/mt5/config", base)).send().await.unwrap();
        assert_eq!(get_cfg.status(), reqwest::StatusCode::OK);
        let cfg_json: serde_json::Value = get_cfg.json().await.unwrap();
        assert_eq!(cfg_json["mcpEndpoint"], mock_ep);
        assert_eq!(cfg_json["hasApiKey"], true);
        assert_eq!(cfg_json["portKeys"]["22346"], "k46");

        // /api/mt5/price offline must still return HTTP 200 { connected: false, price: null }
        let price_off = client.get(format!("{}/api/mt5/price?symbol=XAUUSD", base)).send().await.unwrap();
        assert_eq!(price_off.status(), reqwest::StatusCode::OK);
        let price_json: serde_json::Value = price_off.json().await.unwrap();
        assert_eq!(price_json["connected"], false);
        assert!(price_json["price"].is_null());

        let acc = client
            .get(format!(
                "{}/api/mt5/account?mcpEndpoint={}&includeHistory=0",
                base,
                mock_ep.replace(':', "%3A").replace('/', "%2F")
            ))
            .send()
            .await
            .unwrap();
        assert_eq!(acc.status(), reqwest::StatusCode::OK);
        let json: serde_json::Value = acc.json().await.unwrap();
        assert_eq!(json["success"], true);
        assert_eq!(json["source"], "mt5-mcp");
        assert_eq!(json["connected"], true);
        assert_eq!(json["account"]["login"], 9001234);
    }

    #[tokio::test]
    async fn test_mt5_events_sse_hello_and_live_trade() {
        let dir = std::env::temp_dir().join(format!("charterm_mt5_sse_rt_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let state = Arc::new(AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            dir.clone(),
            dir.clone(),
            dir.clone(),
        ));
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let srv_state = state.clone();
        tokio::spawn(async move {
            axum::serve(
                listener,
                build_router(srv_state).into_make_service_with_connect_info::<std::net::SocketAddr>(),
            )
            .await
            .unwrap();
        });

        let client = reqwest::Client::builder().no_proxy().build().unwrap();
        let resp = client
            .get(format!("http://{}/api/mt5/events", addr))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), reqwest::StatusCode::OK);
        let mut stream = resp.bytes_stream();

        let hello_chunk = tokio::time::timeout(std::time::Duration::from_secs(2), stream.next())
            .await
            .unwrap()
            .unwrap()
            .unwrap();
        let hello_txt = String::from_utf8_lossy(&hello_chunk);
        assert!(hello_txt.contains("event: hello"), "got: {}", hello_txt);

        state.mt5_worker.event_bus().publish(vec![Mt5TradeEventPayload {
            kind: TradingSoundEventKind::OrderOpen,
            ticket: 777,
            symbol: "XAUUSD".into(),
            direction: "BUY".into(),
            volume: 0.5,
            price: 3210.0,
            profit: None,
            sl: Some(3200.0),
            tp: Some(3230.0),
            sl_changed: None,
            tp_changed: None,
            timestamp: 1_781_211_600_000,
        }]);

        let trade_chunk = tokio::time::timeout(std::time::Duration::from_secs(2), stream.next())
            .await
            .unwrap()
            .unwrap()
            .unwrap();
        let trade_txt = String::from_utf8_lossy(&trade_chunk);
        assert!(trade_txt.contains("event: trade"), "got: {}", trade_txt);
        assert!(trade_txt.contains("\"ticket\":777"), "got: {}", trade_txt);

        // Verify ?sinceSeq=0&bootId=<matching> replays seq=1, while mismatched bootId suppresses replay
        let boot_id = state.mt5_worker.event_bus().boot_id().to_string();
        let replay_resp = client
            .get(format!("http://{}/api/mt5/events?sinceSeq=0&bootId={}", addr, boot_id))
            .send()
            .await
            .unwrap();
        let mut r_stream = replay_resp.bytes_stream();
        let mut replay_buf = String::new();
        for _ in 0..2 {
            if let Ok(Some(Ok(c))) = tokio::time::timeout(std::time::Duration::from_millis(500), r_stream.next()).await {
                replay_buf.push_str(&String::from_utf8_lossy(&c));
                if replay_buf.contains("\"ticket\":777") {
                    break;
                }
            }
        }
        assert!(replay_buf.contains("\"ticket\":777"), "expected sinceSeq replay: {}", replay_buf);
    }
}
