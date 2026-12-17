use crate::state::AppState;
use crate::system::{collect_host_snapshot, SystemHostSnapshot};
use axum::extract::State;
use axum::http::{HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Serialize;
use serde_json::json;
use std::sync::Arc;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MainDbStatus {
    pub ok: bool,
    pub size_bytes: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CandleDbStatus {
    pub ok: bool,
    pub total_candles: usize,
    pub series_count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ForexCacheStatus {
    pub entries: usize,
    pub max_entries: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Mt5ServiceStatus {
    pub connected: bool,
    pub startup_resolved: bool,
    pub active_endpoint: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprWsServiceStatus {
    pub connected: bool,
    pub tracked_marks: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TtsServiceStatus {
    pub binary_ready: bool,
    pub cached_clips: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JuliaServiceStatus {
    pub binary_ready: bool,
    pub model_ready: bool,
    pub cached_decisions: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemServicesStatus {
    pub main_db: MainDbStatus,
    pub candle_db: CandleDbStatus,
    pub forex_cache: ForexCacheStatus,
    pub mt5: Mt5ServiceStatus,
    pub propr_ws: ProprWsServiceStatus,
    pub tts: TtsServiceStatus,
    pub julia: JuliaServiceStatus,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemHealthResponse {
    #[serde(flatten)]
    pub snapshot: SystemHostSnapshot,
    pub services: SystemServicesStatus,
    pub collected_at: String,
}

fn no_store_response<T: Serialize>(status: StatusCode, body: T) -> Response {
    let mut resp = (status, Json(body)).into_response();
    resp.headers_mut().insert(
        axum::http::header::CACHE_CONTROL,
        HeaderValue::from_static("no-store, no-cache, must-revalidate"),
    );
    resp
}

pub async fn get_system_health(State(state): State<Arc<AppState>>) -> Response {
    let prev = state.system_prev_sample.lock().clone();
    let server_uptime_secs = state.started_at.elapsed().as_secs();
    let data_dir = state.data_dir.clone();

    let Ok((snapshot, next_sample)) = tokio::task::spawn_blocking(move || {
        collect_host_snapshot(prev.as_ref(), server_uptime_secs, &data_dir)
    })
    .await
    else {
        return no_store_response(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": "Failed to collect host telemetry" }),
        );
    };

    *state.system_prev_sample.lock() = Some(next_sample);

    let main_db_ok = state.main_db.kv_get("__health_probe__").is_ok();
    let main_db_bytes = snapshot.databases.main_db_bytes;

    let (candle_ok, total_candles, series_count) = match state.candle_db.get_database_stats() {
        Ok((total, series)) => (true, total, series.len()),
        Err(_) => (false, 0, 0),
    };

    let cache_stats = state.forex_cache.stats();
    let (tts_bin_ready, tts_cached) = (state.tts.is_binary_available(), state.tts.cached_clips());
    let (julia_bin_ready, julia_model_ready, julia_cached) = state.julia.status_summary();

    let services = SystemServicesStatus {
        main_db: MainDbStatus {
            ok: main_db_ok,
            size_bytes: main_db_bytes,
        },
        candle_db: CandleDbStatus {
            ok: candle_ok,
            total_candles,
            series_count,
        },
        forex_cache: ForexCacheStatus {
            entries: cache_stats.size,
            max_entries: 512,
        },
        mt5: Mt5ServiceStatus {
            connected: state.mt5_worker.is_connected(),
            startup_resolved: state.mt5_worker.has_resolved_startup(),
            active_endpoint: state.mt5_worker.active_endpoint().map(|(label, _)| label),
        },
        propr_ws: ProprWsServiceStatus {
            connected: state.propr_ws.is_connected(),
            tracked_marks: state.propr_ws.get_latest_marks().len(),
        },
        tts: TtsServiceStatus {
            binary_ready: tts_bin_ready,
            cached_clips: tts_cached,
        },
        julia: JuliaServiceStatus {
            binary_ready: julia_bin_ready,
            model_ready: julia_model_ready,
            cached_decisions: julia_cached,
        },
    };

    no_store_response(
        StatusCode::OK,
        SystemHealthResponse {
            snapshot,
            services,
            collected_at: chrono::Utc::now().to_rfc3339(),
        },
    )
}
