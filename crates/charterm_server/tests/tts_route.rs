use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use charterm_server::tts::TtsManager;
use std::os::unix::fs::PermissionsExt;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn tts_route_validates_headers_synthesizes_and_hits_cache() {
    let tmp_dir = std::env::temp_dir().join(format!("charterm-tts-test-{}", std::process::id()));
    std::fs::create_dir_all(&tmp_dir).unwrap();
    let mock_bin = tmp_dir.join("mock_tts.sh");
    let b64 = BASE64.encode(b"RIFFmockwav");
    std::fs::write(
        &mock_bin,
        format!(
            "#!/bin/sh\nwhile IFS= read -r line; do\n  id=$(printf '%s' \"$line\" | sed -n 's/.*\"id\":\\([0-9]*\\).*/\\1/p')\n  printf '{{\"id\":%s,\"ok\":true,\"mime\":\"audio/wav\",\"engineUsed\":\"mock-piper\",\"audioBase64\":\"{b64}\"}}\\n' \"$id\"\ndone\n"
        ),
    )
    .unwrap();
    let mut perms = std::fs::metadata(&mock_bin).unwrap().permissions();
    perms.set_mode(0o755);
    std::fs::set_permissions(&mock_bin, perms).unwrap();

    let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let mut state = AppState::for_test(
        MainDb::open_in_memory(&drizzle).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        tmp_dir.clone(),
        tmp_dir.clone(),
        tmp_dir.clone(),
    );
    state.tts = Arc::new(TtsManager::with_bin(mock_bin));
    let app = build_router(Arc::new(state));

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let bad_ct = client
        .post(format!("http://{addr}/api/audio/tts"))
        .body("text=hi")
        .send()
        .await
        .unwrap();
    assert_eq!(bad_ct.status(), reqwest::StatusCode::UNSUPPORTED_MEDIA_TYPE);

    let first = client
        .post(format!("http://{addr}/api/audio/tts"))
        .json(&serde_json::json!({ "text": "XAUUSD breakout", "lang": "en" }))
        .send()
        .await
        .unwrap();
    assert_eq!(first.status(), reqwest::StatusCode::OK);
    assert_eq!(first.headers().get("X-TTS-Cached").unwrap(), "0");
    assert_eq!(first.headers().get("X-TTS-Engine").unwrap(), "mock-piper");
    assert_eq!(first.bytes().await.unwrap().as_ref(), b"RIFFmockwav");

    let second = client
        .post(format!("http://{addr}/api/audio/tts"))
        .json(&serde_json::json!({ "text": "XAUUSD breakout", "lang": "en" }))
        .send()
        .await
        .unwrap();
    assert_eq!(second.status(), reqwest::StatusCode::OK);
    assert_eq!(second.headers().get("X-TTS-Cached").unwrap(), "1");

    let _ = std::fs::remove_dir_all(&tmp_dir);
}
