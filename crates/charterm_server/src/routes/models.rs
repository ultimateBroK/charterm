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

pub async fn get_models(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(query): Query<ModelsQuery>,
) -> Response {
    let provider = query.provider.as_deref().unwrap_or("");
    match provider {
        "deepseek" => (StatusCode::OK, axum::Json(deepseek_curated())).into_response(),
        "lmstudio" => {
            let base = std::env::var("LMSTUDIO_BASE_URL")
                .unwrap_or_else(|_| "http://localhost:1234/v1".to_string());
            let endpoint = format!("{}/v1/models", base.trim_end_matches('/').trim_end_matches("/v1"));
            let mut req = state.http.get(&endpoint).header("Content-Type", "application/json");
            if let Some(auth) = headers.get("authorization").and_then(|v| v.to_str().ok()) {
                let key = auth.trim_start_matches("Bearer ").trim_start_matches("bearer ").trim();
                if !key.is_empty() {
                    req = req.header("Authorization", format!("Bearer {}", key));
                }
            }
            let Ok(resp) = req.timeout(std::time::Duration::from_secs(5)).send().await else {
                return (StatusCode::OK, axum::Json(serde_json::json!({ "models": [] }))).into_response();
            };
            if !resp.status().is_success() {
                return (StatusCode::OK, axum::Json(serde_json::json!({ "models": [] }))).into_response();
            }
            let Ok(parsed) = resp.json::<OpenAiModelsResp>().await else {
                return (StatusCode::OK, axum::Json(serde_json::json!({ "models": [] }))).into_response();
            };
            let models: Vec<serde_json::Value> = parsed
                .data
                .unwrap_or_default()
                .into_iter()
                .filter_map(|m| m.id)
                .filter(|id| {
                    let l = id.to_ascii_lowercase();
                    !l.contains("embedding")
                        && !l.contains("audio")
                        && !l.contains("tts")
                        && !l.contains("whisper")
                        && !l.contains("dall-e")
                        && !l.contains("moderation")
                        && !l.contains("babbage")
                        && !l.contains("davinci")
                })
                .take(50)
                .map(|id| {
                    let l = id.to_ascii_lowercase();
                    let reasoning = l.contains("r1") || l.contains("reason") || l.contains("thinking") || l.contains("bonsai");
                    let vision = l.contains("vision") || l.contains("vl") || l.contains("multimodal");
                    let mut obj = serde_json::json!({
                        "id": id,
                        "name": id,
                        "reasoning": reasoning,
                        "tools": true
                    });
                    if vision {
                        obj["vision"] = serde_json::Value::Bool(true);
                    }
                    obj
                })
                .collect();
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
    use crate::state::GzipLruCache;
    use parking_lot::Mutex;
    use std::path::Path;
    use tokio::net::TcpListener;

    #[tokio::test]
    async fn test_models_route_curated_and_validation() {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let state = Arc::new(AppState {
            main_db: MainDb::open_in_memory(&drizzle_dir).unwrap(),
            candle_db: CandleDb::open_in_memory().unwrap(),
            client_dir: std::env::temp_dir(),
            public_dir: std::env::temp_dir(),
            gzip_cache: Mutex::new(GzipLruCache::new()),
            http: reqwest::Client::new(),
        });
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
    }
}
