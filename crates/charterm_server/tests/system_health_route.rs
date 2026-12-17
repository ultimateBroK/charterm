use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tokio::net::TcpListener;

async fn spawn_test_server() -> (String, PathBuf) {
    let root = std::env::temp_dir().join(format!("charterm_sys_health_test_{}", std::process::id()));
    let _ = fs::remove_dir_all(&root);
    let client_dir = root.join("dist/client");
    let public_dir = root.join("public");
    fs::create_dir_all(&client_dir).unwrap();
    fs::create_dir_all(&public_dir).unwrap();

    let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let state = Arc::new(AppState::for_test(
        MainDb::open_in_memory(&drizzle_dir).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        client_dir,
        public_dir,
        root.clone(),
    ));
    let app = build_router(state);
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });
    (format!("http://{}", addr), root)
}

#[tokio::test]
async fn get_system_health_returns_no_store_complete_telemetry_and_services() {
    let (base, root) = spawn_test_server().await;
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    let r1 = client
        .get(format!("{base}/api/system/health"))
        .send()
        .await
        .unwrap();
    assert_eq!(r1.status(), 200);
    assert_eq!(
        r1.headers().get("cache-control").and_then(|v| v.to_str().ok()),
        Some("no-store, no-cache, must-revalidate")
    );
    let body1: Value = r1.json().await.unwrap();
    assert!(body1["host"]["arch"].is_string());
    assert!(body1["cpu"]["logicalCores"].as_u64().unwrap_or(0) >= 1);
    assert!(body1["memory"]["totalBytes"].is_u64());
    assert!(body1["databases"].is_object());
    assert!(body1["disks"].is_array());
    assert!(body1["network"].is_array());
    assert!(body1["alerts"].is_array());
    assert!(body1["score"].as_u64().unwrap_or(999) <= 100);
    assert!(matches!(
        body1["status"].as_str(),
        Some("healthy" | "degraded" | "critical")
    ));
    assert_eq!(body1["services"]["mainDb"]["ok"].as_bool(), Some(true));
    assert!(body1["services"]["mainDb"]["sizeBytes"].is_u64());
    assert_eq!(body1["services"]["candleDb"]["ok"].as_bool(), Some(true));
    assert!(body1["services"]["candleDb"]["totalCandles"].is_u64());
    assert!(body1["services"]["candleDb"]["seriesCount"].is_u64());
    assert_eq!(body1["services"]["forexCache"]["maxEntries"].as_u64(), Some(512));
    assert!(body1["services"]["forexCache"]["entries"].is_u64());
    assert!(body1["services"]["mt5"].is_object());
    assert!(body1["services"]["mt5"]["connected"].is_boolean());
    assert!(body1["services"]["mt5"]["startupResolved"].is_boolean());
    assert!(body1["services"]["proprWs"].is_object());
    assert!(body1["services"]["proprWs"]["connected"].is_boolean());
    assert!(body1["services"]["proprWs"]["trackedMarks"].is_u64());
    assert!(body1["services"]["tts"].is_object());
    assert!(body1["services"]["tts"]["binaryReady"].is_boolean());
    assert!(body1["services"]["tts"]["cachedClips"].is_u64());
    assert!(body1["services"]["julia"].is_object());
    assert!(body1["services"]["julia"]["binaryReady"].is_boolean());
    assert!(body1["services"]["julia"]["modelReady"].is_boolean());
    assert!(body1["services"]["julia"]["cachedDecisions"].is_u64());
    assert!(body1["collectedAt"].is_string());

    tokio::time::sleep(std::time::Duration::from_millis(40)).await;
    let r2 = client
        .get(format!("{base}/api/system/health"))
        .send()
        .await
        .unwrap();
    assert_eq!(r2.status(), 200);
    let body2: Value = r2.json().await.unwrap();
    assert!(body2["cpu"]["breakdown"]["usagePct"].as_f64().is_some());

    let _ = fs::remove_dir_all(&root);
}
