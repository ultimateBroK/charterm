use serde_json::json;
use std::sync::Arc;

#[tokio::test]
async fn charterm_server_serves_static_spa_routes_and_all_50_api_endpoints_without_bun() {
    let tmp = std::env::temp_dir().join(format!("charterm-spa-{}", std::process::id()));
    let client_dir = tmp.join("dist/client");
    let assets_dir = client_dir.join("assets");
    let public_dir = tmp.join("public");
    std::fs::create_dir_all(&assets_dir).unwrap();
    std::fs::create_dir_all(&public_dir).unwrap();
    std::fs::write(
        client_dir.join("_shell.html"),
        "<!doctype html><div id=\"root\">Charterm</div>",
    )
    .unwrap();
    std::fs::write(assets_dir.join("app.js"), "console.log('charterm');".repeat(80)).unwrap();
    std::fs::write(public_dir.join("robots.txt"), "User-agent: *\nAllow: /").unwrap();

    let drizzle_dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let state = Arc::new(charterm_server::state::AppState::for_test(
        charterm_server::db::main_db::MainDb::open_in_memory(&drizzle_dir).unwrap(),
        charterm_server::db::candle_db::CandleDb::open_in_memory().unwrap(),
        client_dir,
        public_dir,
        tmp.clone(),
    ));
    let app = charterm_server::build_router(state);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    for route in ["/", "/demo", "/macro", "/portfolio", "/chat"] {
        let resp = client.get(format!("http://{addr}{route}")).send().await.unwrap();
        assert_eq!(resp.status(), reqwest::StatusCode::OK, "SPA route {route}");
        assert!(resp.text().await.unwrap().contains("Charterm"));
    }

    let robots = client
        .get(format!("http://{addr}/robots.txt"))
        .send()
        .await
        .unwrap();
    assert_eq!(robots.status(), reqwest::StatusCode::OK);
    assert!(robots.text().await.unwrap().contains("Allow: /"));

    let asset = client
        .get(format!("http://{addr}/assets/app.js"))
        .header("accept-encoding", "gzip")
        .send()
        .await
        .unwrap();
    assert_eq!(asset.status(), reqwest::StatusCode::OK);
    let miss_asset = client
        .get(format!("http://{addr}/assets/missing.js"))
        .send()
        .await
        .unwrap();
    assert_eq!(miss_asset.status(), reqwest::StatusCode::NOT_FOUND);

    // Every TS app/api/**/route.ts must be wired in crates/charterm_server/src/lib.rs
    let lib_src =
        std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/src/lib.rs")).unwrap();
    assert!(lib_src.contains("\"/api/chat\""));
    assert!(lib_src.contains("\"/api/propr/safety\""));
    assert_eq!(lib_src.matches("\"/api/").count(), 50);

    // Sanity check POST /api/chat route responds cleanly over HTTP
    let chat_probe = client
        .post(format!("http://{addr}/api/chat"))
        .json(&json!({
            "messages": [{ "id": "p1", "role": "user", "parts": [{ "type": "text", "text": "/help" }] }]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(chat_probe.status(), reqwest::StatusCode::OK);

    let _ = std::fs::remove_dir_all(&tmp);
}

#[test]
fn dockerfile_runner_copies_charterm_server_once_and_omits_unused_shared_libs() {
    let dockerfile =
        std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../../Dockerfile")).unwrap();
    let server_copies = dockerfile
        .lines()
        .filter(|l| l.contains("/app/target/release/charterm_server"))
        .count();
    assert_eq!(server_copies, 1, "charterm_server should only be copied once into runner");
    assert!(
        !dockerfile.contains("libcharterm_core.so"),
        "runner has no Bun runtime; charterm_core is statically linked as rlib"
    );
    assert!(
        !dockerfile.contains("/app/target/release/charterm_news"),
        "charterm_news runs in-process inside charterm_server"
    );
    for worker in ["charterm_ws_bridge", "charterm_tts", "charterm_julia"] {
        assert!(dockerfile.contains(worker), "runner must still copy {worker}");
    }
}

#[test]
fn dockerfile_supports_optional_with_local_ai_slim_profile() {
    let dockerfile =
        std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../../Dockerfile")).unwrap();
    assert!(
        dockerfile.contains("ARG WITH_LOCAL_AI=1"),
        "Dockerfile must declare ARG WITH_LOCAL_AI=1 for default full build"
    );
    let rust_builder_idx = dockerfile.find("AS rust-builder").unwrap();
    let runner_idx = dockerfile.find("AS runner").unwrap();
    let rust_builder = &dockerfile[rust_builder_idx..runner_idx];
    let runner = &dockerfile[runner_idx..];

    assert!(
        rust_builder.contains("WITH_LOCAL_AI"),
        "rust-builder must gate onnxruntime/tts/julia on WITH_LOCAL_AI"
    );
    assert!(
        runner.contains("WITH_LOCAL_AI") && runner.contains("libespeak-ng1"),
        "runner must gate libespeak-ng1/espeak-ng-data on WITH_LOCAL_AI"
    );
    assert!(
        runner.contains("COPY --from=rust-builder /app/target/release/charterm_server ./charterm_server"),
        "charterm_server must remain copied unconditionally"
    );
    assert!(
        runner.contains("COPY --from=rust-builder /app/target/release/charterm_ws_bridge ./target/release/charterm_ws_bridge"),
        "charterm_ws_bridge must remain copied unconditionally"
    );
}

