pub mod db;
pub mod http;
pub mod market;
pub mod mt5;
pub mod routes;
pub mod state;

use axum::routing::get;
use axum::Router;
use state::AppState;
use std::sync::Arc;

pub fn build_router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/healthz", get(http::static_files::healthz_handler))
        .route(
            "/api/storage",
            get(routes::storage::get_storage)
                .put(routes::storage::put_storage)
                .delete(routes::storage::delete_storage),
        )
        .route(
            "/api/desk/prefs",
            get(routes::prefs::get_prefs)
                .put(routes::prefs::update_prefs)
                .post(routes::prefs::update_prefs),
        )
        .route("/api/models", get(routes::models::get_models))
        .route("/assets/{*path}", get(http::static_files::serve_asset_handler))
        .fallback(http::static_files::serve_public_or_spa_handler)
        .with_state(state)
}
