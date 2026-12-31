use crate::state::AppState;
use axum::body::Body;
use axum::extract::{Request, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Redirect, Response};
use std::collections::HashMap;
use std::path::{Component, Path, PathBuf};
use std::sync::{Arc, LazyLock};

const MIN_COMPRESS_BYTES: usize = 1024;

// Share the SPA's destinations so bookmarked URLs redirect before loading the shell.
static LEGACY_REDIRECTS: LazyLock<HashMap<&str, &str>> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../../../lib/shell/legacy-redirects.json"))
        .expect("invalid legacy route map")
});

pub fn safe_resolve(base_dir: &Path, raw_pathname: &str) -> Option<PathBuf> {
    let lower = raw_pathname.to_ascii_lowercase();
    if lower.contains("%2e") || lower.contains("%2f") || lower.contains("%5c") || raw_pathname.contains('\\') {
        return None;
    }
    let trimmed = raw_pathname.trim_start_matches('/');
    let rel = Path::new(trimmed);
    let mut joined = base_dir.to_path_buf();
    for comp in rel.components() {
        match comp {
            Component::Normal(part) => joined.push(part),
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => return None,
        }
    }
    Some(joined)
}

fn mime_for_path(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .as_deref()
    {
        Some("js") | Some("mjs") => "application/javascript; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("html") => "text/html; charset=utf-8",
        Some("json") => "application/json; charset=utf-8",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("webp") => "image/webp",
        Some("gif") => "image/gif",
        Some("avif") => "image/avif",
        Some("ico") => "image/x-icon",
        Some("woff2") => "font/woff2",
        Some("woff") => "font/woff",
        Some("ttf") => "font/ttf",
        Some("otf") => "font/otf",
        Some("mp3") => "audio/mpeg",
        Some("wav") => "audio/wav",
        Some("ogg") => "audio/ogg",
        Some("wasm") => "application/wasm",
        Some("txt") | Some("xml") => "text/plain; charset=utf-8",
        Some("map") => "application/json",
        _ => "application/octet-stream",
    }
}

fn is_compressible(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_ascii_lowercase())
            .as_deref(),
        Some("js" | "mjs" | "css" | "svg" | "json" | "html" | "txt" | "xml" | "map")
    )
}

fn accepts_gzip(headers: &HeaderMap) -> bool {
    headers
        .get(header::ACCEPT_ENCODING)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.contains("gzip"))
        .unwrap_or(false)
}

pub async fn serve_asset_handler(
    State(state): State<Arc<AppState>>,
    req: Request<Body>,
) -> Response {
    let pathname = req.uri().path();
    let Some(file_path) = safe_resolve(&state.client_dir, pathname) else {
        return (StatusCode::FORBIDDEN, "Forbidden").into_response();
    };
    if !file_path.is_file() {
        return (StatusCode::NOT_FOUND, "Not Found").into_response();
    }

    let want_gzip = accepts_gzip(req.headers()) && is_compressible(&file_path);
    if want_gzip {
        if let Some(cached) = state.gzip_cache.lock().get(pathname) {
            let mut res = Response::new(Body::from(cached.body.clone()));
            let h = res.headers_mut();
            h.insert(header::CONTENT_TYPE, HeaderValue::from_static(cached.content_type));
            h.insert(header::CONTENT_ENCODING, HeaderValue::from_static("gzip"));
            h.insert(header::VARY, HeaderValue::from_static("Accept-Encoding"));
            h.insert(
                header::CACHE_CONTROL,
                HeaderValue::from_static("public, max-age=31536000, immutable"),
            );
            return res;
        }
    }

    let Ok(bytes) = tokio::fs::read(&file_path).await else {
        return (StatusCode::NOT_FOUND, "Not Found").into_response();
    };
    let mime = mime_for_path(&file_path);
    let raw_bytes = axum::body::Bytes::from(bytes);
    if want_gzip && raw_bytes.len() >= MIN_COMPRESS_BYTES {
        let raw_for_gz = raw_bytes.clone();
        if let Ok(Ok(gz)) = tokio::task::spawn_blocking(move || crate::state::gzip_bytes(&raw_for_gz)).await {
            let gz_bytes = axum::body::Bytes::from(gz);
            let cached = state.gzip_cache.lock().put(
                pathname.to_string(),
                crate::state::GzipCacheEntry {
                    body: gz_bytes,
                    content_type: mime,
                },
            );
            let mut res = Response::new(Body::from(cached.body.clone()));
            let h = res.headers_mut();
            h.insert(header::CONTENT_TYPE, HeaderValue::from_static(cached.content_type));
            h.insert(header::CONTENT_ENCODING, HeaderValue::from_static("gzip"));
            h.insert(header::VARY, HeaderValue::from_static("Accept-Encoding"));
            h.insert(
                header::CACHE_CONTROL,
                HeaderValue::from_static("public, max-age=31536000, immutable"),
            );
            return res;
        }
    }

    let mut res = Response::new(Body::from(raw_bytes));
    let h = res.headers_mut();
    h.insert(header::CONTENT_TYPE, HeaderValue::from_static(mime));
    h.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("public, max-age=31536000, immutable"),
    );
    res
}

pub async fn serve_public_or_spa_handler(
    State(state): State<Arc<AppState>>,
    req: Request<Body>,
) -> Response {
    let pathname = req.uri().path();
    if pathname == "/assets" || pathname.starts_with("/assets/") {
        if safe_resolve(&state.client_dir, pathname).is_none() {
            return (StatusCode::FORBIDDEN, "Forbidden").into_response();
        }
        return (StatusCode::NOT_FOUND, "Not Found").into_response();
    }
    if pathname.starts_with("/api/") || pathname == "/api" {
        return (
            StatusCode::NOT_FOUND,
            axum::Json(serde_json::json!({
                "ok": false,
                "error": format!("API route not yet migrated to charterm_server: {}", pathname),
                "code": "NOT_FOUND"
            })),
        )
            .into_response();
    }

    if matches!(*req.method(), axum::http::Method::GET | axum::http::Method::HEAD) {
        if let Some(dest) = LEGACY_REDIRECTS.get(pathname) {
            return Redirect::permanent(dest).into_response();
        }
    }

    if pathname != "/" {
        let Some(pub_path) = safe_resolve(&state.public_dir, pathname) else {
            return (StatusCode::FORBIDDEN, "Forbidden").into_response();
        };
        if pub_path.is_file() {
            if let Ok(bytes) = tokio::fs::read(&pub_path).await {
                let mime = mime_for_path(&pub_path);
                let mut res = Response::new(Body::from(bytes));
                res.headers_mut()
                    .insert(header::CONTENT_TYPE, HeaderValue::from_static(mime));
                let cache_control = if matches!(pathname, "/sw.js" | "/manifest.json") {
                    "no-cache"
                } else {
                    "public, max-age=86400"
                };
                res.headers_mut().insert(
                    header::CACHE_CONTROL,
                    HeaderValue::from_static(cache_control),
                );
                return res;
            }
        }
    }

    let shell_path = state.client_dir.join("_shell.html");
    let fallback_path = if shell_path.is_file() {
        shell_path
    } else {
        state.client_dir.join("index.html")
    };
    let Ok(meta) = tokio::fs::metadata(&fallback_path).await else {
        return (StatusCode::NOT_FOUND, "SPA shell not built (run bun run build)").into_response();
    };
    let len = meta.len();
    let modified = meta.modified().ok();
    let want_gzip = accepts_gzip(req.headers());

    let cached_pair = {
        let guard = state.shell_cache.lock();
        guard
            .as_ref()
            .filter(|e| e.path == fallback_path && e.len == len && e.modified == modified)
            .map(|e| (e.raw.clone(), e.gzip.clone()))
    };

    let (raw_bytes, gz_bytes) = if let Some(pair) = cached_pair {
        pair
    } else {
        let Ok(html) = tokio::fs::read(&fallback_path).await else {
            return (StatusCode::NOT_FOUND, "SPA shell not built (run bun run build)").into_response();
        };
        let raw_bytes = axum::body::Bytes::from(html);
        let gz_bytes = if raw_bytes.len() >= MIN_COMPRESS_BYTES {
            let raw_for_gz = raw_bytes.clone();
            tokio::task::spawn_blocking(move || crate::state::gzip_bytes(&raw_for_gz))
                .await
                .ok()
                .and_then(Result::ok)
                .map(axum::body::Bytes::from)
        } else {
            None
        };
        *state.shell_cache.lock() = Some(crate::state::ShellCacheEntry {
            path: fallback_path,
            len,
            modified,
            raw: raw_bytes.clone(),
            gzip: gz_bytes.clone(),
        });
        (raw_bytes, gz_bytes)
    };

    if want_gzip {
        if let Some(gz) = gz_bytes {
            let mut res = Response::new(Body::from(gz));
            let h = res.headers_mut();
            h.insert(
                header::CONTENT_TYPE,
                HeaderValue::from_static("text/html; charset=utf-8"),
            );
            h.insert(header::CONTENT_ENCODING, HeaderValue::from_static("gzip"));
            h.insert(header::VARY, HeaderValue::from_static("Accept-Encoding"));
            h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache"));
            return res;
        }
    }

    let mut res = Response::new(Body::from(raw_bytes));
    res.headers_mut().insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("text/html; charset=utf-8"),
    );
    res.headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache"));
    res
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::candle_db::CandleDb;
    use crate::db::main_db::MainDb;
    use axum::routing::get;
    use axum::Router;
    use std::fs;
    use tokio::net::TcpListener;

    async fn spawn_test_app() -> (String, PathBuf) {
        static NEXT_ID: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
        let id = NEXT_ID.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        let root = std::env::temp_dir().join(format!("charterm_static_test_{}_{}", std::process::id(), id));
        let _ = fs::remove_dir_all(&root);
        let client_dir = root.join("dist/client");
        let public_dir = root.join("public");
        fs::create_dir_all(client_dir.join("assets")).unwrap();
        fs::create_dir_all(&public_dir).unwrap();

        let big_js = "console.log('charterm');".repeat(80);
        fs::write(client_dir.join("assets/app.js"), &big_js).unwrap();
        fs::write(client_dir.join("_shell.html"), "<!doctype html><html><body>SPA</body></html>").unwrap();
        fs::write(public_dir.join("manifest.json"), r#"{"name":"Charterm"}"#).unwrap();
        fs::write(root.join("secret.txt"), "top-secret").unwrap();

        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let state = Arc::new(AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            client_dir,
            public_dir,
            root.clone(),
        ));

        let app = Router::new()
            .route("/healthz", get(crate::http::health::healthz_handler))
            .route("/assets/{*path}", get(serve_asset_handler))
            .fallback(serve_public_or_spa_handler)
            .with_state(state);

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            axum::serve(listener, app).await.unwrap();
        });
        (format!("http://{}", addr), root)
    }

    #[tokio::test]
    async fn test_static_assets_security_and_404_never_falls_back_to_html() {
        let (base, root) = spawn_test_app().await;
        let client = reqwest::Client::builder().no_proxy().no_gzip().build().unwrap();

        let res = client
            .get(format!("{}/assets/app.js", base))
            .header("Accept-Encoding", "gzip")
            .send()
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        assert_eq!(res.headers().get("content-encoding").unwrap(), "gzip");
        assert_eq!(
            res.headers().get("cache-control").unwrap(),
            "public, max-age=31536000, immutable"
        );

        let direct = reqwest::Client::builder()
            .no_proxy()
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .unwrap();
        for (alias, dest) in LEGACY_REDIRECTS.iter() {
            assert!(!LEGACY_REDIRECTS.contains_key(dest));
            let response = direct.get(format!("{base}{alias}")).send().await.unwrap();
            assert_eq!(response.status(), StatusCode::PERMANENT_REDIRECT);
            assert_eq!(response.headers()[header::LOCATION], *dest);
        }

        let miss = client
            .get(format!("{}/assets/stale-chunk.js", base))
            .send()
            .await
            .unwrap();
        assert_eq!(miss.status(), StatusCode::NOT_FOUND);

        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let host_port = base.trim_start_matches("http://");
        for trav_path in [
            "/assets/../../secret.txt",
            "/assets/%2e%2e/%2e%2e/secret.txt",
            "/../../secret.txt",
            "/%2e%2e/secret.txt",
        ] {
            let mut stream = tokio::net::TcpStream::connect(host_port).await.unwrap();
            let raw_req = format!("GET {} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n", trav_path);
            stream.write_all(raw_req.as_bytes()).await.unwrap();
            let mut resp_buf = String::new();
            stream.read_to_string(&mut resp_buf).await.unwrap();
            assert!(
                resp_buf.starts_with("HTTP/1.1 403 Forbidden"),
                "Expected 403 for {}, got: {}",
                trav_path,
                resp_buf
            );
            assert!(!resp_buf.contains("top-secret"));
        }

        let bare_assets = client
            .get(format!("{}/assets/", base))
            .send()
            .await
            .unwrap();
        assert_eq!(bare_assets.status(), StatusCode::NOT_FOUND);

        let man = client
            .get(format!("{}/manifest.json", base))
            .send()
            .await
            .unwrap();
        assert_eq!(man.status(), StatusCode::OK);
        assert!(man.text().await.unwrap().contains("Charterm"));

        let spa = client
            .get(format!("{}/portfolio", base))
            .send()
            .await
            .unwrap();
        assert_eq!(spa.status(), StatusCode::OK);
        assert!(spa.text().await.unwrap().contains("SPA"));

        assert_eq!(mime_for_path(Path::new("cover.jpg")), "image/jpeg");
        assert_eq!(mime_for_path(Path::new("cover.JPEG")), "image/jpeg");
        assert_eq!(mime_for_path(Path::new("chart.webp")), "image/webp");
        assert_eq!(mime_for_path(Path::new("alert.mp3")), "audio/mpeg");
        assert_eq!(mime_for_path(Path::new("font.ttf")), "font/ttf");
        assert_eq!(mime_for_path(Path::new("engine.wasm")), "application/wasm");

        let _ = fs::remove_dir_all(&root);
    }

    #[tokio::test]
    async fn test_shell_cache_serves_gzip_and_invalidates_on_change() {
        let (base, root) = spawn_test_app().await;
        let big_html = format!("<!doctype html><html><body>{}</body></html>", "charterm ".repeat(200));
        let shell_path = root.join("dist/client/_shell.html");
        fs::write(&shell_path, &big_html).unwrap();

        let client = reqwest::Client::builder().no_proxy().no_gzip().build().unwrap();
        let res = client
            .get(format!("{}/portfolio", base))
            .header("Accept-Encoding", "gzip")
            .send()
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        assert_eq!(res.headers().get("content-encoding").unwrap(), "gzip");
        let gz_len = res.bytes().await.unwrap().len();
        assert!(gz_len < big_html.len() / 2);

        let updated = format!("<!doctype html><html><body>UPDATED-{}</body></html>", "v2 ".repeat(220));
        fs::write(&shell_path, &updated).unwrap();
        let plain = client.get(format!("{}/portfolio", base)).send().await.unwrap();
        assert_eq!(plain.status(), StatusCode::OK);
        assert!(plain.text().await.unwrap().contains("UPDATED-"));

        let _ = fs::remove_dir_all(&root);
    }
}
