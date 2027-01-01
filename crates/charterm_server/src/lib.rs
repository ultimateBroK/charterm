pub mod ai;
pub mod charts;
mod crypto;
pub mod db;
pub mod demo;
pub mod env_loader;
pub mod exness;
pub mod gate;
pub mod http;
pub mod market;
pub mod mt5;
pub mod propr;
pub mod routes;
pub mod state;
pub mod telegram;
pub mod tts;

use axum::routing::{get, post};
use axum::Router;
use state::AppState;
use std::sync::Arc;

pub fn build_router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/healthz", get(http::health::healthz_handler))
        .route("/readyz", get(http::health::readyz_handler))
        .route("/metrics", get(http::health::metrics_handler))
        .route(
            "/api/system/health",
            get(http::health::system_health_handler),
        )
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
        .route("/api/chat", post(routes::chat::post_chat))
        .route(
            "/api/desk/cache",
            get(routes::desk_cache::get_cache_stats).delete(routes::desk_cache::delete_cache),
        )
        .route("/api/desk/series", get(routes::desk_series::get_desk_series))
        .route("/api/desk/session", get(routes::desk_session::get_desk_session))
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
            "/api/desk/watchlist",
            get(routes::desk_watchlist::get_desk_watchlist),
        )
        .route(
            "/api/desk/correlation",
            get(routes::desk_correlation::get_desk_correlation),
        )
        .route(
            "/api/desk/structure",
            get(routes::desk_structure::get_desk_structure),
        )
        .route(
            "/api/desk/structure-scan",
            get(routes::desk_structure_scan::get_desk_structure_scan)
                .post(routes::desk_structure_scan::post_desk_structure_scan),
        )
        .route(
            "/api/desk/signals",
            get(routes::desk_signals::get_desk_signals),
        )
        .route(
            "/api/desk/signals/{id}",
            get(routes::desk_signals::get_desk_signal_by_id),
        )
        .route(
            "/api/desk/signals/{id}/link-execution",
            post(routes::desk_signals::post_link_signal_execution),
        )
        .route(
            "/api/desk/interpret",
            post(routes::desk_interpret::post_desk_interpret),
        )
        .route("/api/desk/orb", get(routes::desk_orb::get_desk_orb))
        .route(
            "/api/desk/orb/signals",
            get(routes::desk_orb::get_desk_orb_signals)
                .post(routes::desk_orb::post_desk_orb_signals),
        )
        .route(
            "/api/audio/tts",
            get(routes::tts::get_tts).post(routes::tts::post_tts),
        )
        .route(
            "/api/desk/candle-stream",
            get(routes::candle_stream::get_candle_stream),
        )
        .route(
            "/api/mt5/config",
            get(routes::mt5::get_mt5_config)
                .post(routes::mt5::put_mt5_config)
                .put(routes::mt5::put_mt5_config),
        )
        .route("/api/mt5/account", get(routes::mt5::get_mt5_account))
        .route("/api/mt5/price", get(routes::mt5::get_mt5_price))
        .route("/api/mt5/events", get(routes::mt5::get_mt5_events))
        .route(
            "/api/mt5/risk-guard",
            get(routes::mt5_risk_guard::get_mt5_risk_guard)
                .post(routes::mt5_risk_guard::post_mt5_risk_guard),
        )
        .route(
            "/api/mt5/webhook",
            post(routes::mt5_webhook::post_mt5_webhook),
        )
        .route(
            "/api/mt5/shadow-counterfactuals",
            get(routes::mt5_shadow::get_mt5_shadow_counterfactuals)
                .post(routes::mt5_shadow::post_mt5_shadow_counterfactuals),
        )
        .route(
            "/api/mt5/strategy-fingerprint",
            get(routes::mt5_fingerprint::get_mt5_strategy_fingerprint)
                .post(routes::mt5_fingerprint::post_mt5_strategy_fingerprint),
        )
        .route(
            "/api/mt5/trade-chart",
            get(routes::mt5_trade_chart::get_or_post_mt5_trade_chart)
                .post(routes::mt5_trade_chart::get_or_post_mt5_trade_chart),
        )
        .route("/api/telegram/test", post(routes::telegram::post_telegram_test))
        .route("/api/telegram/test-chart", post(routes::telegram::post_telegram_test_chart))
        .route("/api/telegram/send-positions", post(routes::telegram::post_telegram_send_positions))
        .route("/api/telegram/send-direct-positions", post(routes::telegram::post_telegram_send_direct_positions))
        .route("/api/telegram/send-position-charts", post(routes::telegram::post_telegram_send_position_charts))
        .route("/api/telegram/send-account-growth", post(routes::telegram::post_telegram_send_account_growth))
        .route("/api/gate/demo", get(demo::snapshot).post(demo::submit))
        .route("/api/gate/market", get(routes::gate_market::market))
        .route("/api/gate/account", get(routes::gate::get_gate_account))
        .route(
            "/api/gate/config",
            get(routes::gate::get_gate_config).post(routes::gate::post_gate_config),
        )
        .route("/api/gate/history", get(routes::gate::get_gate_history))
        .route("/api/gate/telegram-report", post(routes::gate::post_gate_telegram_report))
        .route("/api/propr/account", get(routes::propr::get_propr_account))
        .route(
            "/api/propr/config",
            get(routes::propr::get_propr_config).post(routes::propr::post_propr_config),
        )
        .route(
            "/api/propr/margin-config",
            get(routes::propr::get_propr_margin_config).put(routes::propr::put_propr_margin_config),
        )
        .route(
            "/api/propr/orders",
            post(routes::propr::post_propr_orders)
                .delete(routes::propr::delete_propr_orders)
                .put(routes::propr::put_propr_orders),
        )
        .route(
            "/api/propr/safety",
            get(routes::propr::get_propr_safety).put(routes::propr::put_propr_safety),
        )
        .route("/api/propr/stream", get(routes::propr::get_propr_stream))
        .route(
            "/api/exness/config",
            get(routes::exness::get_exness_config).post(routes::exness::post_exness_config),
        )
        .route("/api/exness/snapshot", get(routes::exness::get_exness_snapshot))
        .route("/api/exness/instruments", get(routes::exness::get_exness_instruments))
        .route("/api/exness/history", get(routes::exness::get_exness_history))
        .route("/api/exness/orders", post(routes::exness::post_exness_orders))
        .route("/api/exness/operations/{id}", get(routes::exness::get_exness_operation))
        .route("/api/exness/stream", get(routes::exness::get_exness_stream))
        .route("/assets/{*path}", get(http::static_files::serve_asset_handler))
        .fallback(http::static_files::serve_public_or_spa_handler)
        .layer(axum::middleware::from_fn(http::compression::api_gzip_middleware))
        .layer(axum::middleware::from_fn_with_state(
            state.clone(),
            http::policy::enforce_route_policy,
        ))
        .layer(axum::middleware::from_fn_with_state(
            state.clone(),
            http::metrics::request_metrics_middleware,
        ))
        .with_state(state)
}
