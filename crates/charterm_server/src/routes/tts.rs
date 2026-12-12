use crate::state::AppState;
use crate::tts::{TtsAudio, TtsError};
use axum::extract::{Query, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::json;
use std::sync::Arc;

#[derive(Deserialize)]
pub struct TtsGetQuery {
    pub status: Option<String>,
    pub warm: Option<String>,
    pub text: Option<String>,
    pub lang: Option<String>,
    pub voice: Option<String>,
    pub speed: Option<f64>,
}

#[derive(Deserialize)]
pub struct TtsRequestBody {
    pub warm: Option<bool>,
    pub text: Option<String>,
    pub lang: Option<String>,
    pub voice: Option<String>,
    pub speed: Option<f64>,
}

fn tts_audio_response(audio: TtsAudio) -> Response {
    let mut resp = (StatusCode::OK, audio.bytes).into_response();
    let mime = HeaderValue::from_str(&audio.mime)
        .unwrap_or_else(|_| HeaderValue::from_static("audio/wav"));
    resp.headers_mut().insert(axum::http::header::CONTENT_TYPE, mime);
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

fn tts_err_response(err: TtsError) -> Response {
    match err {
        TtsError::BadInput(m) => (StatusCode::BAD_REQUEST, Json(json!({ "error": m }))).into_response(),
        TtsError::Unavailable(m) => {
            (StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "error": m }))).into_response()
        }
    }
}

pub async fn get_tts(
    State(state): State<Arc<AppState>>,
    Query(q): Query<TtsGetQuery>,
) -> Response {
    if q.status.as_deref() == Some("1") {
        return (StatusCode::OK, Json(state.tts.status().await)).into_response();
    }
    if q.warm.as_deref() == Some("1") {
        return match state.tts.warm(q.lang.as_deref()).await {
            Ok(()) => (StatusCode::OK, Json(json!({ "ok": true, "warmed": true }))).into_response(),
            Err(err) => tts_err_response(err),
        };
    }
    let text = q.text.as_deref().unwrap_or("").trim();
    if text.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Missing text parameter" })),
        )
            .into_response();
    }
    if text.chars().count() > 240 {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Text exceeds 240 characters" })),
        )
            .into_response();
    }
    match state
        .tts
        .speak(text, q.lang.as_deref(), q.voice.as_deref(), q.speed)
        .await
    {
        Ok(audio) => tts_audio_response(audio),
        Err(err) => tts_err_response(err),
    }
}

pub async fn post_tts(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    raw_body: String,
) -> Response {
    let ct_base = headers
        .get(axum::http::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .split(';')
        .next()
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    if ct_base != "application/json" && !ct_base.ends_with("+json") {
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
        return match state.tts.warm(body.lang.as_deref()).await {
            Ok(()) => (StatusCode::OK, Json(json!({ "ok": true, "warmed": true }))).into_response(),
            Err(err) => tts_err_response(err),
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
        Ok(audio) => tts_audio_response(audio),
        Err(err) => tts_err_response(err),
    }
}
