use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use futures_util::StreamExt;
use serde_json::json;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::net::TcpListener;

struct TempDirGuard(PathBuf);

impl TempDirGuard {
    fn new(prefix: &str) -> Self {
        static COUNTER: AtomicU64 = AtomicU64::new(0);
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        let seq = COUNTER.fetch_add(1, Ordering::Relaxed);
        let path = std::env::temp_dir().join(format!(
            "{prefix}-{}-{nanos}-{seq}",
            std::process::id()
        ));
        std::fs::create_dir_all(&path).expect("create temp test dir");
        Self(path)
    }

    fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for TempDirGuard {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

#[tokio::test]
async fn sse_streams_terminate_promptly_on_shutdown() {
    let tmp = TempDirGuard::new("charterm-sse-shutdown");
    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open(tmp.path(), &drizzle).unwrap();
    let candle_db = CandleDb::open(tmp.path()).unwrap();
    let state = Arc::new(AppState::for_test(
        main_db,
        candle_db,
        tmp.path().to_path_buf(),
        tmp.path().to_path_buf(),
        tmp.path().to_path_buf(),
    ));

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let base = format!("http://{addr}");

    let sd_rx = state.subscribe_shutdown();
    let serve_state = Arc::clone(&state);
    let server = tokio::spawn(async move {
        let mut rx = sd_rx;
        axum::serve(
            listener,
            build_router(serve_state)
                .into_make_service_with_connect_info::<std::net::SocketAddr>(),
        )
        .with_graceful_shutdown(async move {
            let _ = rx.wait_for(|v| *v).await;
        })
        .await
        .unwrap();
    });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let mt5_resp = client
        .get(format!("{base}/api/mt5/events"))
        .send()
        .await
        .unwrap();
    assert_eq!(mt5_resp.status(), 200);
    let candle_resp = client
        .get(format!(
            "{base}/api/desk/candle-stream?symbol=XAUUSD&timeframe=h1"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(candle_resp.status(), 200);

    let mut mt5_stream = mt5_resp.bytes_stream();
    let mut candle_stream = candle_resp.bytes_stream();
    assert!(mt5_stream.next().await.is_some());
    assert!(candle_stream.next().await.is_some());
    assert_eq!(
        state.metrics.sse_active_connections.load(Ordering::SeqCst),
        1,
        "expected active candle SSE connection guard before shutdown"
    );

    state.trigger_shutdown();

    let res = tokio::time::timeout(Duration::from_secs(3), server).await;
    assert!(res.is_ok(), "server hung past 3s with SSE streams open");
    assert!(res.unwrap().is_ok(), "server task panicked");

    let mt5_end = tokio::time::timeout(Duration::from_secs(1), mt5_stream.next()).await;
    assert!(mt5_end.is_ok(), "mt5 SSE stream did not close promptly");
    assert!(mt5_end.unwrap().is_none(), "expected EOF on mt5 SSE stream");

    let candle_end = tokio::time::timeout(Duration::from_secs(1), candle_stream.next()).await;
    assert!(
        candle_end.is_ok(),
        "candle SSE stream did not close promptly"
    );
    assert!(
        candle_end.unwrap().is_none(),
        "expected EOF on candle SSE stream"
    );

    assert_eq!(
        state.metrics.sse_active_connections.load(Ordering::SeqCst),
        0,
        "expected candle SSE connection guard to drop on shutdown"
    );
}

#[tokio::test]
async fn propr_sse_stream_terminates_promptly_on_shutdown() {
    let tmp = TempDirGuard::new("charterm-propr-sse-shutdown");
    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open(tmp.path(), &drizzle).unwrap();
    let candle_db = CandleDb::open(tmp.path()).unwrap();

    // Reserve then immediately close a local port so Propr WS fails fast without external network.
    let closed_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let closed_port = closed_listener.local_addr().unwrap().port();
    drop(closed_listener);

    let cfg_path = tmp.path().join("propr-server-config.json");
    let ws_url = format!("ws://127.0.0.1:{closed_port}/ws");
    std::fs::write(
        &cfg_path,
        serde_json::to_string(&json!({
            "apiKey": "pk_beta_test_shutdown_0001",
            "env": "beta",
            "baseUrl": format!("http://127.0.0.1:{closed_port}/v1"),
            "wsUrl": ws_url,
        }))
        .unwrap(),
    )
    .unwrap();

    let mut st = AppState::for_test(
        main_db,
        candle_db,
        tmp.path().to_path_buf(),
        tmp.path().to_path_buf(),
        tmp.path().to_path_buf(),
    );
    st.propr_config_path = cfg_path;
    st.propr_ws_url_override = Some(ws_url);
    let state = Arc::new(st);

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let base = format!("http://{addr}");

    let sd_rx = state.subscribe_shutdown();
    let serve_state = Arc::clone(&state);
    let server = tokio::spawn(async move {
        let mut rx = sd_rx;
        axum::serve(
            listener,
            build_router(serve_state)
                .into_make_service_with_connect_info::<std::net::SocketAddr>(),
        )
        .with_graceful_shutdown(async move {
            let _ = rx.wait_for(|v| *v).await;
        })
        .await
        .unwrap();
    });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let propr_resp = client
        .get(format!("{base}/api/propr/stream"))
        .send()
        .await
        .unwrap();
    assert_eq!(propr_resp.status(), 200);
    let content_type = propr_resp
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    assert!(
        content_type.contains("text/event-stream"),
        "expected text/event-stream content-type, got {content_type}"
    );

    let mut propr_stream = propr_resp.bytes_stream();
    assert!(propr_stream.next().await.is_some());

    state.trigger_shutdown();

    let res = tokio::time::timeout(Duration::from_secs(3), server).await;
    assert!(res.is_ok(), "server hung past 3s with propr SSE stream open");
    assert!(res.unwrap().is_ok(), "server task panicked");

    let propr_end = tokio::time::timeout(Duration::from_secs(1), propr_stream.next()).await;
    assert!(propr_end.is_ok(), "propr SSE stream did not close promptly");
    assert!(
        propr_end.unwrap().is_none(),
        "expected EOF on propr SSE stream"
    );
}
