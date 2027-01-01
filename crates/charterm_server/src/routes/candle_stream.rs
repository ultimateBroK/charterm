use crate::market::aggregator::CandleSource;
use crate::market::catalog::ensure_source_catalog_loaded;
use crate::market::feed_hub::PreferredDataSource;
use crate::market::instruments::{all_known_pairs, get_dynamic_instrument, resolve_symbol};
use crate::market::schedule::{is_candle_interval_hard_closed, normalize_timeframe, timeframe_ms, to_unix_millis};
use crate::routes::prefs::load_saved_data_source;
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{header, HeaderValue};
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use futures_util::stream::{self, Stream};
use serde::Deserialize;
use std::convert::Infallible;
use std::sync::Arc;
use std::time::Duration;
use tokio_stream::wrappers::BroadcastStream;
use tokio_stream::StreamExt;

#[derive(Debug, Deserialize)]
pub struct CandleStreamQuery {
    pub symbol: Option<String>,
    pub timeframe: Option<String>,
    pub source: Option<String>,
}

pub async fn get_candle_stream(
    State(state): State<Arc<AppState>>,
    Query(q): Query<CandleStreamQuery>,
) -> Response {
    let raw_sym = q
        .symbol
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("XAUUSD")
        .to_uppercase();
    let timeframe = normalize_timeframe(
        q.timeframe
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or("m1"),
    );
    let saved_src = if q.source.as_deref().is_none_or(|s| s.trim().is_empty()) {
        load_saved_data_source(&state)
    } else {
        None
    };
    let effective_src = q.source.as_deref().or(saved_src.as_deref());
    let preferred = match effective_src {
        Some("propr") => Some(PreferredDataSource::Propr),
        Some("exness") => Some(PreferredDataSource::Exness),
        Some("gate") => Some(PreferredDataSource::Gate),
        Some("mt5") => Some(PreferredDataSource::Mt5),
        Some("auto") => Some(PreferredDataSource::Auto),
        _ => None,
    };

    if get_dynamic_instrument(&raw_sym).is_none()
        && !all_known_pairs().iter().any(|p| p.symbol == raw_sym)
    {
        let cat_src = match preferred {
            Some(PreferredDataSource::Propr) => "propr",
            Some(PreferredDataSource::Mt5) => "mt5",
            _ => "gate",
        };
        ensure_source_catalog_loaded(&state, cat_src).await;
    }
    let symbol = resolve_symbol(&raw_sym).unwrap_or(raw_sym);

    let sub = state.feed_hub.subscribe(&symbol, &timeframe, preferred);
    let step_ms = timeframe_ms(&timeframe);
    let initial = sub.initial_candle.clone().filter(|c| {
        c.source == CandleSource::ProprWs
            || !is_candle_interval_hard_closed(&symbol, to_unix_millis(c.time), step_ms)
    });

    let rx_stream = BroadcastStream::new(sub.rx).filter_map(move |item| {
        let candle = item.ok()?;
        if candle.source != CandleSource::ProprWs
            && is_candle_interval_hard_closed(&candle.symbol, to_unix_millis(candle.time), step_ms)
        {
            return None;
        }
        serde_json::to_string(&candle).ok().map(|json| Ok::<Event, Infallible>(Event::default().data(json)))
    });

struct SseConnectionGuard {
    metrics: Arc<crate::http::metrics::ServerMetrics>,
}

impl SseConnectionGuard {
    fn new(metrics: Arc<crate::http::metrics::ServerMetrics>) -> Self {
        metrics
            .sse_active_connections
            .fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        Self { metrics }
    }
}

impl Drop for SseConnectionGuard {
    fn drop(&mut self) {
        self.metrics
            .sse_active_connections
            .fetch_sub(1, std::sync::atomic::Ordering::Relaxed);
    }
}

    let guard = sub.guard;
    let sse_guard = SseConnectionGuard::new(state.metrics.clone());
    let initial_freshness = state
        .feed_hub
        .get_feed_freshness(&symbol, chrono::Utc::now().timestamp_millis());
    let mut initial_events: Vec<Result<Event, Infallible>> = Vec::with_capacity(2);
    if let Ok(json) = serde_json::to_string(&initial_freshness) {
        initial_events.push(Ok(Event::default().event("freshness").data(json)));
    }
    if let Some(json) = initial.and_then(|c| serde_json::to_string(&c).ok()) {
        initial_events.push(Ok(Event::default().data(json)));
    }
    let initial_stream = stream::iter(initial_events);

    let mut interval = tokio::time::interval(Duration::from_secs(5));
    interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
    let state_c = state.clone();
    let sym_c = symbol.clone();
    let freshness_stream = stream::unfold(
        (interval, true),
        move |(mut ticker, skip_first)| {
            let state_c = state_c.clone();
            let sym_c = sym_c.clone();
            async move {
                if skip_first {
                    ticker.tick().await;
                }
                ticker.tick().await;
                let freshness = state_c
                    .feed_hub
                    .get_feed_freshness(&sym_c, chrono::Utc::now().timestamp_millis());
                let json = serde_json::to_string(&freshness).ok()?;
                Some((
                    Ok::<Event, Infallible>(Event::default().event("freshness").data(json)),
                    (ticker, false),
                ))
            }
        },
    );

    let live_stream = stream::select(rx_stream, freshness_stream);
    let combined: std::pin::Pin<Box<dyn Stream<Item = Result<Event, Infallible>> + Send>> =
        Box::pin(initial_stream.chain(live_stream).map(move |evt| {
            let _keep_alive = (&guard, &sse_guard);
            evt
        }));

    let mut res = Sse::new(crate::http::sse::until_shutdown(
        combined,
        state.subscribe_shutdown(),
    ))
    .keep_alive(KeepAlive::new().interval(Duration::from_secs(15)).text("ping"))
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
    use crate::market::aggregator::CandleSource;
    use crate::state::AppState;
    use futures_util::StreamExt;
    use std::path::Path;
    use std::sync::Arc;
    use std::time::Duration;
    use tokio::net::TcpListener;

    #[tokio::test]
    async fn test_candle_stream_sse_and_disconnect_cleanup() {
        let dir = std::env::temp_dir().join(format!("charterm_sse_candle_{}", std::process::id()));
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
            .get(format!("http://{}/api/desk/candle-stream?symbol=BTCUSD&timeframe=m1&source=gate", addr))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), reqwest::StatusCode::OK);
        assert!(resp
            .headers()
            .get("content-type")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
            .contains("text/event-stream"));
        assert!(resp
            .headers()
            .get("cache-control")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
            .contains("no-cache"));
        assert_eq!(
            resp.headers().get("x-accel-buffering").and_then(|v| v.to_str().ok()),
            Some("no")
        );

        let mut stream = resp.bytes_stream();
        // Saturday 2026-12-12T12:00:00Z -> open for 24/7 crypto BTCUSD
        let sat_ms = 1_797_076_800_000_i64;
        state.feed_hub.ingest_tick("BTCUSD", 90_000.0, sat_ms, CandleSource::GateWs);

        let mut received = String::new();
        let deadline = tokio::time::Instant::now() + Duration::from_secs(2);
        while tokio::time::Instant::now() < deadline {
            match tokio::time::timeout_at(deadline, stream.next()).await {
                Ok(Some(Ok(chunk))) => {
                    received.push_str(&String::from_utf8_lossy(&chunk));
                    if received.contains("event: freshness") && received.contains("\"symbol\":\"BTCUSD\"") {
                        break;
                    }
                }
                other => panic!("unexpected stream item: {:?}", other),
            }
        }
        assert!(received.contains("event: freshness"), "got: {}", received);
        assert!(received.contains("\"ageBasis\""), "got: {}", received);
        assert!(received.contains("\"symbol\":\"BTCUSD\""), "got: {}", received);
        assert!(received.contains("90000"), "got: {}", received);

        drop(stream);
        tokio::time::sleep(Duration::from_millis(80)).await;
        assert_eq!(state.feed_hub.get_subscriber_count("BTCUSD"), 0);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
