use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tokio::net::TcpListener;

fn main() {
    let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    // Load `.env` and `.env.local` before initializing Tokio worker threads or reading config env vars.
    let loaded = charterm_server::env_loader::load_dotenv_dir(&cwd);
    if loaded > 0 {
        println!("[charterm_server] loaded {loaded} env entries from .env / .env.local");
    }
    let rt = tokio::runtime::Runtime::new().expect("tokio runtime");
    rt.block_on(async_main(cwd));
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

async fn async_main(cwd: PathBuf) {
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
    let bind_addr = format!("0.0.0.0:{}", port);
    let listener = TcpListener::bind(&bind_addr)
        .await
        .unwrap_or_else(|e| panic!("Bind {} failed: {}", bind_addr, e));
    println!("[charterm_server] listening on http://{}", bind_addr);

    let (signal_tx, signal_rx) = tokio::sync::oneshot::channel::<()>();
    let serve_state = state.clone();
    let mut serve_handle = tokio::spawn(async move {
        axum::serve(
            listener,
            charterm_server::build_router(serve_state)
                .into_make_service_with_connect_info::<std::net::SocketAddr>(),
        )
        .with_graceful_shutdown(async move {
            let _ = signal_rx.await;
        })
        .await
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
