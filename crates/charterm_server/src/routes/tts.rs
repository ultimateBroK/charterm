use crate::state::AppState;
use crate::tts::TtsError;
use axum::extract::State;
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::json;
use std::sync::Arc;

#[derive(Deserialize)]
pub struct TtsRequestBody {
    pub warm: Option<bool>,
    pub text: Option<String>,
    pub lang: Option<String>,
    pub voice: Option<String>,
    pub speed: Option<f64>,
}

pub async fn post_tts(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    raw_body: String,
) -> Response {
    let ct = headers
        .get(axum::http::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_ascii_lowercase();
    if !ct.contains("application/json") {
        return (
            StatusCode::UNSUPPORTED_MEDIA_TYPE,
            Json(json!({ "error": "Expected application/json" })),
        )
            .into_response();
    }

    let body: TtsRequestBody = match serde_json::from_str(&raw_body) {
        Ok(b) => b,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(json!({ "error": "Invalid JSON body" })),
            )
                .into_response()
        }
    };

    if body.warm.unwrap_or(false) {
        return match state.tts.warm().await {
            Ok(()) => (StatusCode::OK, Json(json!({ "ok": true, "warmed": true }))).into_response(),
            Err(TtsError::BadInput(m)) => {
                (StatusCode::BAD_REQUEST, Json(json!({ "error": m }))).into_response()
            }
            Err(TtsError::Unavailable(m)) => {
                (StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "error": m }))).into_response()
            }
        };
    }

    let text = body.text.as_deref().unwrap_or("");
    match state
        .tts
        .speak(
            text,
            body.lang.as_deref(),
            body.voice.as_deref(),
            body.speed,
        )
        .await
    {
        Ok(audio) => {
            let mut resp = (StatusCode::OK, audio.bytes).into_response();
            if let Ok(v) = HeaderValue::from_str(&audio.mime) {
                resp.headers_mut().insert(axum::http::header::CONTENT_TYPE, v);
            }
            if let Ok(v) = HeaderValue::from_str(&audio.engine_used) {
                resp.headers_mut().insert("X-TTS-Engine", v);
            }
            resp.headers_mut().insert(
                "X-TTS-Cached",
                HeaderValue::from_static(if audio.cached { "1" } else { "0" }),
            );
            resp.headers_mut().insert(
                axum::http::header::CACHE_CONTROL,
                HeaderValue::from_static("no-store, no-cache, must-revalidate"),
            );
            resp
        }
        Err(TtsError::BadInput(m)) => {
            (StatusCode::BAD_REQUEST, Json(json!({ "error": m }))).into_response()
        }
        Err(TtsError::Unavailable(m)) => {
            (StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "error": m }))).into_response()
        }
    }
}
