use crate::ai::provider::{resolve_provider_base_url, resolve_provider_server_key, ProviderId};
use crate::http::guard::{verify_lan_access_req, OptionalPeerIp};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use serde::Deserialize;
use std::sync::Arc;

#[derive(Debug, Deserialize)]
pub struct ModelsQuery {
    pub provider: Option<String>,
}

#[derive(Debug, Deserialize)]
struct OpenAiModelsResp {
    data: Option<Vec<OpenAiModelItem>>,
}

#[derive(Debug, Deserialize)]
struct OpenAiModelItem {
    id: Option<String>,
}

fn deepseek_curated() -> serde_json::Value {
    serde_json::json!({
        "models": [{
            "id": "deepseek-flash",
            "name": "DeepSeek Flash",
            "reasoning": true,
            "tools": true,
            "vision": true,
            "contextWindow": 1000000
        }]
    })
}

fn google_curated() -> serde_json::Value {
    serde_json::json!({
        "models": [
            {
                "id": "gemini-helium",
                "name": "Gemini Helium",
                "reasoning": true,
                "tools": true,
                "vision": true,
                "contextWindow": 1048576
            },
            {
                "id": "gemini-4-hydrogen",
                "name": "Gemini 4 Hydrogen",
                "reasoning": true,
                "tools": true,
                "vision": true,
                "contextWindow": 1048576
            },
            {
                "id": "gemini-4-neon",
                "name": "Gemini 4 Neon",
                "reasoning": true,
                "tools": true,
                "vision": true,
                "contextWindow": 1048576
            },
            {
                "id": "gemini-4-carbon",
                "name": "Gemini 4 Carbon",
                "reasoning": true,
                "tools": true,
                "vision": true,
                "contextWindow": 1048576
            },
            {
                "id": "gemini-3.8-flash",
                "name": "Gemini 3.8 Flash",
                "reasoning": true,
                "tools": true,
                "vision": true,
                "contextWindow": 1048576
            },
            {
                "id": "gemini-3.1-flash-lite",
                "name": "Gemini 3.1 Flash-Lite",
                "reasoning": true,
                "tools": true,
                "vision": true,
                "contextWindow": 1048576
            }
        ]
    })
}

fn extract_models_key(headers: &HeaderMap) -> String {
    if let Some(auth) = headers.get("authorization").and_then(|v| v.to_str().ok()) {
        let key = auth
            .trim_start_matches("Bearer ")
            .trim_start_matches("bearer ")
            .trim();
        if !key.is_empty() {
            return key.to_string();
        }
    }
    for h_name in ["x-api-key", "x-provider-key"] {
        if let Some(k) = headers
            .get(h_name)
            .and_then(|v| v.to_str().ok())
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            return k.to_string();
        }
    }
    String::new()
}

pub async fn get_models(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(query): Query<ModelsQuery>,
) -> Response {
    let provider = query.provider.as_deref().unwrap_or("").trim().to_ascii_lowercase();
    match provider.as_str() {
        "deepseek" => (StatusCode::OK, axum::Json(deepseek_curated())).into_response(),
        "google" | "gemini" | "aistudio" => {
            let client_key = extract_models_key(&headers);
            let server_key = if verify_lan_access_req(&headers, peer_ip).authorized {
                resolve_provider_server_key(&state, ProviderId::Google)
            } else {
                String::new()
            };
            let api_key = if !client_key.is_empty() { client_key } else { server_key };
            if api_key.is_empty() {
                return (StatusCode::OK, axum::Json(google_curated())).into_response();
            }

            let base = resolve_provider_base_url(&state, ProviderId::Google);
            let endpoint = format!("{}/models", base.trim_end_matches('/'));
            let Ok(resp) = state
                .http
                .get(&endpoint)
                .header("Authorization", format!("Bearer {api_key}"))
                .header("Content-Type", "application/json")
                .timeout(std::time::Duration::from_secs(6))
                .send()
                .await
            else {
                return (StatusCode::OK, axum::Json(google_curated())).into_response();
            };
            if !resp.status().is_success() {
                return (StatusCode::OK, axum::Json(google_curated())).into_response();
            }
            let Ok(parsed) = resp.json::<OpenAiModelsResp>().await else {
                return (StatusCode::OK, axum::Json(google_curated())).into_response();
            };

            let models: Vec<serde_json::Value> = parsed
                .data
                .unwrap_or_default()
                .into_iter()
                .filter_map(|m| m.id)
                .map(|raw| raw.strip_prefix("models/").unwrap_or(&raw).to_string())
                .filter(|id| {
                    let l = id.to_ascii_lowercase();
                    !l.contains("embedding")
                        && !l.contains("audio")
                        && !l.contains("tts")
                        && !l.contains("whisper")
                        && !l.contains("imagen")
                        && !l.contains("veo")
                        && !l.contains("aqa")
                        && !l.contains("lyria")
                        && !l.contains("robotics")
                        && !l.contains("live")
                        && !l.contains("transcribe")
                        && !l.contains("image")
                        && (l.starts_with("gemini") || l.starts_with("gemma"))
                })
                .take(50)
                .map(|id| {
                    let l = id.to_ascii_lowercase();
                    let reasoning = l.starts_with("gemini-helium")
                        || l.starts_with("gemini-4")
                        || l.starts_with("gemini-3")
                        || l.starts_with("gemini-2.5")
                        || l.contains("thinking");
                    let vision = l.starts_with("gemini");
                    serde_json::json!({
                        "id": id,
                        "name": id,
                        "reasoning": reasoning,
                        "tools": true,
                        "vision": vision,
                        "contextWindow": 1048576
                    })
                })
                .collect();

            if models.is_empty() {
                return (StatusCode::OK, axum::Json(google_curated())).into_response();
            }
            (StatusCode::OK, axum::Json(serde_json::json!({ "models": models }))).into_response()
        }
        _ => (StatusCode::BAD_REQUEST, axum::Json(serde_json::json!({ "error": "Invalid provider" }))).into_response(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::candle_db::CandleDb;
    use crate::db::main_db::MainDb;
    use std::path::Path;
    use tokio::net::TcpListener;

    #[tokio::test]
    async fn test_models_route_curated_and_validation() {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let mut state = AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            std::env::temp_dir(),
            std::env::temp_dir(),
            std::env::temp_dir(),
        );
        // Exercise the curated fallback without consulting the host's Google configuration.
        let mock = TcpListener::bind("127.0.0.1:0").await.unwrap();
        state.ai_base_url_override = Some(format!("http://{}", mock.local_addr().unwrap()));
        tokio::spawn(async move {
            let app = axum::Router::new().route("/models", axum::routing::get(|| async {
                axum::Json(serde_json::json!({"data": []}))
            }));
            axum::serve(mock, app).await.unwrap();
        });
        let state = Arc::new(state);
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            axum::serve(listener, crate::build_router(state)).await.unwrap();
        });
        let base = format!("http://{}", addr);
        let client = reqwest::Client::builder().no_proxy().build().unwrap();

        let bad = client.get(format!("{}/api/models?provider=unknown", base)).send().await.unwrap();
        assert_eq!(bad.status(), StatusCode::BAD_REQUEST);

        let ds: serde_json::Value = client
            .get(format!("{}/api/models?provider=deepseek", base))
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        assert_eq!(ds["models"][0]["id"], "deepseek-flash");
        assert_eq!(ds["models"][0]["reasoning"], true);

        let gg: serde_json::Value = client
            .get(format!("{}/api/models?provider=google", base))
            .header("x-provider-key", "test-only")
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        assert_eq!(gg["models"][0]["id"], "gemini-helium");
        assert_eq!(gg["models"][0]["vision"], true);

        let lm = client
            .get(format!("{}/api/models?provider=lmstudio", base))
            .send()
            .await
            .unwrap();
        assert_eq!(lm.status(), StatusCode::BAD_REQUEST);
    }
}
