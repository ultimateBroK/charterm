// Local preview with Terminal data and the simulator only. No broker order routes.
use axum::{routing::get, Router};
use charterm_server::{
    db::{candle_db::CandleDb, main_db::MainDb},
    demo,
    http::static_files::{serve_asset_handler, serve_public_or_spa_handler},
    routes::{self, gate_market::market},
    state::AppState,
};
use std::sync::Arc;

#[tokio::main]
async fn main() {
    let root = std::env::current_dir().unwrap();
    let state = AppState::for_test(
        MainDb::open(&root.join("data/demo-preview"), &root.join("drizzle")).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        root.join("dist/client"),
        root.join("public"),
        root,
    );
    let state = Arc::new(state);
    demo::start(state.clone()).unwrap();
    let router = Router::new()
        .route("/api/gate/demo", get(demo::snapshot).post(demo::submit))
        .route(
            "/api/desk/series",
            get(routes::desk_series::get_desk_series),
        )
        .route(
            "/api/desk/session",
            get(routes::desk_session::get_desk_session),
        )
        .route(
            "/api/desk/market-schedule",
            get(routes::desk_session::get_desk_session),
        )
        .route(
            "/api/desk/calendar",
            get(routes::desk_calendar::get_desk_calendar),
        )
        .route(
            "/api/desk/symbols",
            get(routes::desk_watchlist::get_desk_symbols),
        )
        .route(
            "/api/desk/candle-stream",
            get(routes::candle_stream::get_candle_stream),
        )
        .route(
            "/api/desk/structure",
            get(routes::desk_structure::get_desk_structure),
        )
        .route("/api/gate/market", get(market))
        .route("/assets/{*path}", get(serve_asset_handler))
        .fallback(serve_public_or_spa_handler)
        .layer(axum::middleware::from_fn_with_state(
            state.clone(),
            charterm_server::http::policy::enforce_route_policy,
        ))
        .with_state(state);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:4188")
        .await
        .unwrap();
    println!("http://127.0.0.1:4188/demo");
    axum::serve(listener, router).await.unwrap();
}
