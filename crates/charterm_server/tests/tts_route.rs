#![cfg(unix)]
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
            "#!/bin/sh\nwhile IFS= read -r line; do\n  id=$(printf '%s' \"$line\" | sed -n 's/.*\"id\":\"\\([^\"]*\\)\".*/\\1/p')\n  lang=$(printf '%s' \"$line\" | sed -n 's/.*\"lang\":\"\\([^\"]*\\)\".*/\\1/p')\n  printf '{{\"id\":\"%s\",\"ok\":true,\"mime\":\"audio/wav\",\"engineUsed\":\"mock-%s\",\"audioBase64\":\"{b64}\",\"warmed\":{{\"lang\":\"%s\"}}}}\\n' \"$id\" \"${{lang:-en}}\" \"${{lang:-en}}\"\ndone\n"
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

    // Default lang must be "en" (matching TS route) and wire ID must be string
    let first = client
        .post(format!("http://{addr}/api/audio/tts"))
        .json(&serde_json::json!({ "text": "XAUUSD breakout", "speed": 1.0 }))
        .send()
        .await
        .unwrap();
    assert_eq!(first.status(), reqwest::StatusCode::OK);
    assert_eq!(first.headers().get("X-TTS-Cached").unwrap(), "0");
    assert_eq!(first.headers().get("X-TTS-Engine").unwrap(), "mock-en");
    assert_eq!(first.bytes().await.unwrap().as_ref(), b"RIFFmockwav");

    let second = client
        .post(format!("http://{addr}/api/audio/tts"))
        .json(&serde_json::json!({ "text": "XAUUSD breakout" }))
        .send()
        .await
        .unwrap();
    assert_eq!(second.status(), reqwest::StatusCode::OK);
    assert_eq!(second.headers().get("X-TTS-Cached").unwrap(), "1");

    // GET /api/audio/tts parity (status, warm, audio)
    let status_res: serde_json::Value = client
        .get(format!("http://{addr}/api/audio/tts?status=1"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(status_res["ok"], true);

    let warm_res: serde_json::Value = client
        .get(format!("http://{addr}/api/audio/tts?warm=1&lang=vi"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(warm_res["warmed"], true);

    let get_audio = client
        .get(format!("http://{addr}/api/audio/tts?text=Hello+desk&lang=en"))
        .send()
        .await
        .unwrap();
    assert_eq!(get_audio.status(), reqwest::StatusCode::OK);
    assert_eq!(get_audio.bytes().await.unwrap().as_ref(), b"RIFFmockwav");

    let _ = std::fs::remove_dir_all(&tmp_dir);
}

#[tokio::test]
async fn tts_manager_recovers_after_midflight_worker_exit() {
    let tmp_dir = std::env::temp_dir().join(format!("charterm-tts-crash-{}", std::process::id()));
    std::fs::create_dir_all(&tmp_dir).unwrap();
    let mock_bin = tmp_dir.join("flaky_tts.sh");
    let flag_file = tmp_dir.join("crashed_once");
    let b64 = BASE64.encode(b"RIFFrecovered");
    // First invocation exits immediately without replying; second invocation responds normally.
    std::fs::write(
        &mock_bin,
        format!(
            "#!/bin/sh\nif [ ! -f \"{}\" ]; then\n  touch \"{}\"\n  exit 1\nfi\nwhile IFS= read -r line; do\n  id=$(printf '%s' \"$line\" | sed -n 's/.*\"id\":\"\\([^\"]*\\)\".*/\\1/p')\n  printf '{{\"id\":\"%s\",\"ok\":true,\"mime\":\"audio/wav\",\"engineUsed\":\"recovered\",\"audioBase64\":\"{b64}\"}}\\n' \"$id\"\ndone\n",
            flag_file.display(),
            flag_file.display()
        ),
    )
    .unwrap();
    let mut perms = std::fs::metadata(&mock_bin).unwrap().permissions();
    perms.set_mode(0o755);
    std::fs::set_permissions(&mock_bin, perms).unwrap();

    let mgr = TtsManager::with_bin(mock_bin);
    let err = mgr.speak("First try crashes", Some("en"), None, None).await;
    assert!(err.is_err(), "first call must fail cleanly on worker exit");

    let ok = mgr
        .speak("Second try respawns", Some("en"), None, None)
        .await
        .expect("worker must respawn cleanly without hanging");
    assert_eq!(ok.bytes, b"RIFFrecovered");
    assert_eq!(ok.engine_used, "recovered");

    let _ = std::fs::remove_dir_all(&tmp_dir);
}
