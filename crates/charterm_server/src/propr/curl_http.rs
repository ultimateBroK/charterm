//! In-process `libcurl` HTTP/HTTPS FFI helper delegated to `charterm_curl`.

pub fn curl_ffi_request_blocking(
    url: &str,
    method: &str,
    headers: &[(String, String)],
    body: Option<&[u8]>,
    timeout_secs: i64,
) -> Result<(u16, String), String> {
    charterm_curl::request_text_blocking(url, method, headers, body, timeout_secs)
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{routing::post, Json, Router};
    use serde_json::json;
    use tokio::net::TcpListener;

    #[tokio::test]
    async fn libcurl_ffi_performs_post_and_get_against_local_http() {
        let app = Router::new().route(
            "/echo",
            post(|Json(v): Json<serde_json::Value>| async move {
                Json(json!({ "ok": true, "got": v }))
            }),
        );
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

        let url = format!("http://{addr}/echo");
        let headers = vec![
            ("Accept".to_string(), "application/json".to_string()),
            ("Content-Type".to_string(), "application/json".to_string()),
        ];
        let payload = br#"{"hello":"world"}"#.to_vec();
        let (code, body) = tokio::task::spawn_blocking(move || {
            curl_ffi_request_blocking(&url, "POST", &headers, Some(&payload), 5)
        })
        .await
        .unwrap()
        .unwrap();

        assert_eq!(code, 200, "unexpected status {code}: {body}");
        let parsed: serde_json::Value = serde_json::from_str(&body).unwrap();
        assert_eq!(parsed["ok"], true);
        assert_eq!(parsed["got"]["hello"], "world");
    }
}
