use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use std::io::ErrorKind;
use std::net::{IpAddr, SocketAddr, UdpSocket};
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tokio::net::TcpListener;

fn format_bind_addr(host: &str, port: u16) -> String {
    let trimmed = host.trim();
    if trimmed.contains(':') && !trimmed.starts_with('[') {
        format!("[{trimmed}]:{port}")
    } else {
        format!("{trimmed}:{port}")
    }
}

fn is_wildcard_host(raw_host: Option<&str>) -> bool {
    match raw_host.map(str::trim) {
        None | Some("") | Some("0.0.0.0") | Some("::") | Some("[::]") => true,
        Some(_) => false,
    }
}

fn detect_lan_ipv4() -> Option<String> {
    let sock = UdpSocket::bind("0.0.0.0:0").ok()?;
    sock.connect("1.1.1.1:80").ok()?;
    match sock.local_addr().ok()?.ip() {
        IpAddr::V4(v4) if !v4.is_loopback() && !v4.is_unspecified() => Some(v4.to_string()),
        _ => None,
    }
}

async fn bind_listeners(raw_host: Option<&str>, port: u16) -> Vec<TcpListener> {
    if !is_wildcard_host(raw_host) {
        let addr = format_bind_addr(raw_host.unwrap_or("127.0.0.1"), port);
        let listener = TcpListener::bind(&addr)
            .await
            .unwrap_or_else(|e| panic!("Bind {addr} failed: {e}"));
        return vec![listener];
    }

    let v6_addr = format!("[::]:{port}");
    let v4_addr = format!("0.0.0.0:{port}");

    match TcpListener::bind(&v6_addr).await {
        Ok(v6) => {
            let bound_port = v6.local_addr().map(|a| a.port()).unwrap_or(port);
            let v4_same_port = format!("0.0.0.0:{bound_port}");
            // On dual-stack Linux (bindv6only=0), [::] already accepts IPv4 and binding
            // 0.0.0.0 returns AddrInUse. On IPV6_V6ONLY hosts, keep both listeners.
            match TcpListener::bind(&v4_same_port).await {
                Ok(v4) => vec![v6, v4],
                Err(e) if e.kind() == ErrorKind::AddrInUse => vec![v6],
                Err(_) => vec![v6],
            }
        }
        Err(v6_err) => {
            let v4 = TcpListener::bind(&v4_addr)
                .await
                .unwrap_or_else(|v4_err| panic!("Bind {v6_addr} ({v6_err}) and {v4_addr} ({v4_err}) failed"));
            vec![v4]
        }
    }
}

fn print_listen_banner(raw_host: Option<&str>, port: u16, listeners: &[TcpListener]) {
    let addrs: Vec<SocketAddr> = listeners.iter().filter_map(|l| l.local_addr().ok()).collect();
    let has_v6 = addrs.iter().any(|a| a.is_ipv6());
    let bound_desc = addrs
        .iter()
        .map(ToString::to_string)
        .collect::<Vec<_>>()
        .join(", ");

    if is_wildcard_host(raw_host) {
        println!("[charterm_server] listening on http://localhost:{port} (bind {bound_desc})");
        println!("  local:   http://127.0.0.1:{port}");
        if has_v6 {
            println!("  ipv6:    http://[::1]:{port}");
        }
        if let Some(lan_ip) = detect_lan_ipv4() {
            println!("  network: http://{lan_ip}:{port}");
        }
    } else if let Some(host) = raw_host.map(str::trim).filter(|s| !s.is_empty()) {
        println!("[charterm_server] listening on http://{}", format_bind_addr(host, port));
    } else {
        println!("[charterm_server] listening on {bound_desc}");
    }
}

async fn serve_listeners(
    listeners: Vec<TcpListener>,
    serve_state: Arc<AppState>,
    signal_rx: tokio::sync::oneshot::Receiver<()>,
) -> std::io::Result<()> {
    let (shutdown_tx, shutdown_rx) = tokio::sync::watch::channel(false);
    tokio::spawn(async move {
        let _ = signal_rx.await;
        let _ = shutdown_tx.send(true);
    });

    let router = charterm_server::build_router(serve_state);
    let mut tasks = Vec::with_capacity(listeners.len());
    for listener in listeners {
        let app = router.clone();
        let mut rx = shutdown_rx.clone();
        tasks.push(
            std::future::IntoFuture::into_future(
                axum::serve(
                    listener,
                    app.into_make_service_with_connect_info::<SocketAddr>(),
                )
                .with_graceful_shutdown(async move {
                    while !*rx.borrow() {
                        if rx.changed().await.is_err() {
                            break;
                        }
                    }
                }),
            ),
        );
    }

    futures_util::future::try_join_all(tasks).await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_format_bind_addr_and_wildcard() {
        assert_eq!(format_bind_addr("127.0.0.1", 3000), "127.0.0.1:3000");
        assert_eq!(format_bind_addr("::1", 3000), "[::1]:3000");
        assert_eq!(format_bind_addr("[::1]", 3000), "[::1]:3000");
        assert_eq!(format_bind_addr(" 192.168.1.14 ", 3000), "192.168.1.14:3000");

        assert!(is_wildcard_host(None));
        assert!(is_wildcard_host(Some("")));
        assert!(is_wildcard_host(Some("0.0.0.0")));
        assert!(is_wildcard_host(Some("::")));
        assert!(is_wildcard_host(Some("[::]")));
        assert!(!is_wildcard_host(Some("127.0.0.1")));
        assert!(!is_wildcard_host(Some("192.168.1.14")));
    }

    #[tokio::test]
    async fn test_wildcard_bind_serves_ipv4_and_ipv6_loopback() {
        let listeners = bind_listeners(None, 0).await;
        let port = listeners[0].local_addr().unwrap().port();
        let has_v6 = listeners.iter().any(|l| l.local_addr().unwrap().is_ipv6());

        let (tx, rx) = tokio::sync::oneshot::channel::<()>();
        let router = axum::Router::new().route("/ping", axum::routing::get(|| async { "pong" }));
        let (stop_tx, stop_rx) = tokio::sync::watch::channel(false);
        tokio::spawn(async move {
            let _ = rx.await;
            let _ = stop_tx.send(true);
        });
        for listener in listeners {
            let app = router.clone();
            let mut srx = stop_rx.clone();
            tokio::spawn(async move {
                let _ = axum::serve(listener, app)
                    .with_graceful_shutdown(async move {
                        while !*srx.borrow() {
                            if srx.changed().await.is_err() {
                                break;
                            }
                        }
                    })
                    .await;
            });
        }

        let client = reqwest::Client::builder().no_proxy().build().unwrap();
        let v4_res = client
            .get(format!("http://127.0.0.1:{port}/ping"))
            .send()
            .await
            .unwrap();
        assert_eq!(v4_res.text().await.unwrap(), "pong");

        if has_v6 {
            let v6_res = client
                .get(format!("http://[::1]:{port}/ping"))
                .send()
                .await
                .unwrap();
            assert_eq!(v6_res.text().await.unwrap(), "pong");
        }
        let _ = tx.send(());
    }
}

fn print_startup_summary(state: &AppState, env_loaded: usize) {
    use charterm_server::http::logging;
    let ds_ok = !charterm_server::ai::provider::resolve_provider_server_key(
        state,
        charterm_server::ai::provider::ProviderId::DeepSeek,
    )
    .is_empty();
    let gg_ok = !charterm_server::ai::provider::resolve_provider_server_key(
        state,
        charterm_server::ai::provider::ProviderId::Google,
    )
    .is_empty();
    let ds_model = charterm_server::ai::provider::resolve_model_id(
        charterm_server::ai::provider::ProviderId::DeepSeek,
        None,
    );
    let gg_model = charterm_server::ai::provider::resolve_model_id(
        charterm_server::ai::provider::ProviderId::Google,
        None,
    );
    let effort = charterm_server::ai::provider::resolve_reasoning_effort();
    let decision_provider = std::env::var("DECISION_PROVIDER")
        .unwrap_or_else(|_| "julia".into())
        .trim()
        .to_ascii_lowercase();
    let decision_status = state.decision.startup_status_line();

    logging::info(
        "boot",
        format!(
            "env={env_loaded} log={} format={} db=data/{{charterm,market-history}}.sqlite",
            logging::active_level().json_label(),
            logging::active_format_name()
        ),
    );
    logging::info(
        "boot",
        format!(
            "ai deepseek={}({ds_model}, effort={effort}) google={}({gg_model})",
            if ds_ok { "key:ok" } else { "key:none" },
            if gg_ok { "key:ok" } else { "key:none" }
        ),
    );
    if decision_provider == "jev" {
        let jev_ok = std::env::var("TYPESAFE_API_KEY")
            .ok()
            .is_some_and(|s| !s.trim().is_empty());
        logging::info(
            "boot",
            format!(
                "decision provider=jev api_key={}",
                if jev_ok { "ok" } else { "missing" }
            ),
        );
    } else if decision_status.contains("ready") {
        logging::info("boot", format!("decision {decision_status}"));
    } else {
        logging::warn("boot", format!("decision {decision_status}"));
    }
    logging::info(
        "boot",
        format!("workers mt5_enabled={} signal_evaluator=on wal_checkpoint=300s", state.mt5_worker.config_store().load().enabled),
    );
}

fn main() {
    let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    // Load `.env` and `.env.local` before initializing Tokio worker threads or reading config env vars.
    let loaded = charterm_server::env_loader::load_dotenv_dir(&cwd);
    let rt = tokio::runtime::Runtime::new().expect("tokio runtime");
    rt.block_on(async_main(cwd, loaded));
}

async fn wait_for_shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            sig.recv().await;
        } else {
            std::future::pending::<()>().await;
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => println!("[charterm_server] received SIGINT; starting graceful shutdown"),
        _ = terminate => println!("[charterm_server] received SIGTERM; starting graceful shutdown"),
    }
}

async fn async_main(cwd: PathBuf, env_loaded: usize) {
    let data_dir = cwd.join("data");
    let drizzle_dir = cwd.join("drizzle");
    let client_dir = cwd.join("dist/client");
    let public_dir = cwd.join("public");

    let main_db = MainDb::open(&data_dir, &drizzle_dir).expect("Failed to open main SQLite");
    let candle_db = CandleDb::open(&data_dir).expect("Failed to open candle SQLite");

    let state = Arc::new(AppState::new(
        main_db,
        candle_db,
        client_dir,
        public_dir,
        cwd,
        reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(10))
            .build()
            .expect("reqwest client"),
    ));

    state
        .mt5_worker
        .set_signal_db_hook(Arc::clone(&state.main_db), Arc::clone(&state.candle_db));

    let shutdown_rx = state.subscribe_shutdown();
    let worker_handle = state
        .mt5_worker
        .ensure_started_with_shutdown(shutdown_rx.clone());

    charterm_server::demo::start(state.clone()).expect("restore demo trading");
    charterm_server::propr::break_even::start(state.clone());
    let maintenance_state = state.clone();
    let mut maint_rx = shutdown_rx.clone();
    let maint_handle = tokio::spawn(async move {
        let mut ticker = tokio::time::interval(Duration::from_secs(300));
        ticker.tick().await;
        loop {
            tokio::select! {
                _ = maint_rx.changed() => {
                    if *maint_rx.borrow() {
                        break;
                    }
                }
                _ = ticker.tick() => {
                    maintenance_state.main_db.checkpoint();
                    maintenance_state.candle_db.checkpoint();
                }
            }
        }
    });

    let eval_handle =
        charterm_server::market::signal_evaluator::spawn_signal_evaluator(state.clone());

    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(3000);
    let raw_host = std::env::var("HOST").ok();
    let listeners = bind_listeners(raw_host.as_deref(), port).await;
    print_listen_banner(raw_host.as_deref(), port, &listeners);
    print_startup_summary(&state, env_loaded);

    let (signal_tx, signal_rx) = tokio::sync::oneshot::channel::<()>();
    let serve_state = state.clone();
    let mut serve_handle = tokio::spawn(async move {
        serve_listeners(listeners, serve_state, signal_rx).await
    });

    tokio::select! {
        res = &mut serve_handle => {
            match res {
                Ok(Ok(())) => {}
                Ok(Err(e)) => panic!("axum serve failed: {e}"),
                Err(e) => panic!("axum serve task panicked: {e}"),
            }
        }
        _ = wait_for_shutdown_signal() => {
            state.trigger_shutdown();
            let _ = signal_tx.send(());
            match tokio::time::timeout(Duration::from_secs(5), &mut serve_handle).await {
                Ok(Ok(Ok(()))) => {}
                Ok(Ok(Err(e))) => panic!("axum serve failed: {e}"),
                Ok(Err(e)) => panic!("axum serve task panicked: {e}"),
                Err(_) => {
                    eprintln!(
                        "[charterm_server] axum serve did not drain within 5s deadline; forcing final checkpoint"
                    );
                    serve_handle.abort();
                    let _ = serve_handle.await;
                }
            }
        }
    }

    if let Some(h) = worker_handle {
        if tokio::time::timeout(Duration::from_secs(5), h).await.is_err() {
            eprintln!("[charterm_server] mt5_worker did not stop within 5s deadline");
        }
    }
    if tokio::time::timeout(Duration::from_secs(5), maint_handle)
        .await
        .is_err()
    {
        eprintln!("[charterm_server] maintenance loop did not stop within 5s deadline");
    }
    if tokio::time::timeout(Duration::from_secs(5), eval_handle)
        .await
        .is_err()
    {
        eprintln!("[charterm_server] signal_evaluator did not stop within 5s deadline");
    }

    if let Err(e) = state.main_db.checkpoint_truncate() {
        eprintln!("[charterm_server] final main_db WAL truncate failed: {e}");
    }
    if let Err(e) = state.candle_db.checkpoint_truncate() {
        eprintln!("[charterm_server] final candle_db WAL truncate failed: {e}");
    }
    println!("[charterm_server] graceful shutdown complete");
}
