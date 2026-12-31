use axum::body::{to_bytes, Body};
use axum::extract::Request;
use axum::http::{header, HeaderValue};
use axum::middleware::Next;
use axum::response::Response;

const MIN_API_GZIP_BYTES: usize = 1024;
const MAX_API_GZIP_BYTES: usize = 8 * 1024 * 1024;

fn accepts_gzip(req: &Request) -> bool {
    req.headers()
        .get(header::ACCEPT_ENCODING)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.contains("gzip"))
        .unwrap_or(false)
}

fn should_gzip_response(res: &Response) -> bool {
    if !res.status().is_success() {
        return false;
    }
    if res.headers().contains_key(header::CONTENT_ENCODING) {
        return false;
    }
    let is_json = res
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_ascii_lowercase().starts_with("application/json"))
        .unwrap_or(false);
    if !is_json {
        return false;
    }
    if let Some(len) = res
        .headers()
        .get(header::CONTENT_LENGTH)
        .and_then(|v| v.to_str().ok())
        .and_then(|s| s.parse::<usize>().ok())
    {
        if len < MIN_API_GZIP_BYTES || len > MAX_API_GZIP_BYTES {
            return false;
        }
    }
    true
}

pub async fn api_gzip_middleware(req: Request, next: Next) -> Response {
    let want_gzip = req.uri().path().starts_with("/api/") && accepts_gzip(&req);
    let res = next.run(req).await;
    if !want_gzip || !should_gzip_response(&res) {
        return res;
    }

    let (mut parts, body) = res.into_parts();
    let Ok(bytes) = to_bytes(body, MAX_API_GZIP_BYTES).await else {
        return Response::from_parts(parts, Body::empty());
    };
    if bytes.len() < MIN_API_GZIP_BYTES {
        return Response::from_parts(parts, Body::from(bytes));
    }

    let raw_for_gz = bytes.clone();
    let Ok(Ok(gz)) = tokio::task::spawn_blocking(move || crate::state::gzip_bytes(&raw_for_gz)).await
    else {
        return Response::from_parts(parts, Body::from(bytes));
    };

    if gz.len() >= bytes.len() {
        return Response::from_parts(parts, Body::from(bytes));
    }

    parts
        .headers
        .insert(header::CONTENT_ENCODING, HeaderValue::from_static("gzip"));
    parts
        .headers
        .insert(header::VARY, HeaderValue::from_static("Accept-Encoding"));
    if let Ok(len_val) = HeaderValue::from_str(&gz.len().to_string()) {
        parts.headers.insert(header::CONTENT_LENGTH, len_val);
    }
    Response::from_parts(parts, Body::from(gz))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::StatusCode;
    use axum::routing::get;
    use axum::{Json, Router};
    use tokio::net::TcpListener;

    async fn spawn_api_test_app() -> String {
        let app = Router::new()
            .route(
                "/api/big",
                get(|| async {
                    let rows: Vec<_> = (0..120)
                        .map(|i| serde_json::json!({ "ts": 1700000000 + i, "symbol": "XAUUSD", "close": 2650.5 }))
                        .collect();
                    Json(serde_json::json!({ "ok": true, "bars": rows }))
                }),
            )
            .route(
                "/api/small",
                get(|| async { Json(serde_json::json!({ "ok": true })) }),
            )
            .route(
                "/api/stream",
                get(|| async {
                    Response::builder()
                        .header(header::CONTENT_TYPE, "text/event-stream")
                        .body(Body::from("data: ping\n\n".repeat(150)))
                        .unwrap()
                }),
            )
            .layer(axum::middleware::from_fn(api_gzip_middleware));

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            axum::serve(listener, app).await.unwrap();
        });
        format!("http://{addr}")
    }

    #[tokio::test]
    async fn test_api_gzip_compresses_large_json_only() {
        let base = spawn_api_test_app().await;
        let client = reqwest::Client::builder().no_proxy().no_gzip().build().unwrap();

        let big = client
            .get(format!("{base}/api/big"))
            .header("Accept-Encoding", "gzip")
            .send()
            .await
            .unwrap();
        assert_eq!(big.status(), StatusCode::OK);
        assert_eq!(big.headers().get("content-encoding").unwrap(), "gzip");
        let gz_len = big.bytes().await.unwrap().len();
        assert!(gz_len < 1200, "expected compressed JSON < 1200B, got {gz_len}");

        let small = client
            .get(format!("{base}/api/small"))
            .header("Accept-Encoding", "gzip")
            .send()
            .await
            .unwrap();
        assert_eq!(small.status(), StatusCode::OK);
        assert!(small.headers().get("content-encoding").is_none());

        let sse = client
            .get(format!("{base}/api/stream"))
            .header("Accept-Encoding", "gzip")
            .send()
            .await
            .unwrap();
        assert_eq!(sse.status(), StatusCode::OK);
        assert!(sse.headers().get("content-encoding").is_none());
    }
}
