use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use std::path::PathBuf;
use std::sync::Arc;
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
    state.mt5_worker.ensure_started();

    let maintenance_state = state.clone();
    tokio::spawn(async move {
        let mut ticker = tokio::time::interval(std::time::Duration::from_secs(300));
        ticker.tick().await;
        loop {
            ticker.tick().await;
            maintenance_state.main_db.checkpoint();
            maintenance_state.candle_db.checkpoint();
        }
    });

    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(3000);
    let bind_addr = format!("0.0.0.0:{}", port);
    let listener = TcpListener::bind(&bind_addr)
        .await
        .unwrap_or_else(|e| panic!("Bind {} failed: {}", bind_addr, e));
    println!("[charterm_server] listening on http://{}", bind_addr);
    axum::serve(
        listener,
        charterm_server::build_router(state)
            .into_make_service_with_connect_info::<std::net::SocketAddr>(),
    )
    .await
    .expect("axum serve failed");
}
