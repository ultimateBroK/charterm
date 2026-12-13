use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use serde_json::json;
use std::sync::Arc;
use tokio::net::TcpListener;

async fn spawn_test_server() -> (String, Arc<AppState>) {
    let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let tmp = std::env::temp_dir();
    let state = Arc::new(AppState::for_test(
        main_db,
        candle_db,
        tmp.clone(),
        tmp.clone(),
        tmp,
    ));
    let app = build_router(state.clone());
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });
    (format!("http://{}", addr), state)
}

#[tokio::test]
async fn desk_cache_get_and_delete_by_key_and_prefix() {
    let (base, state) = spawn_test_server().await;
    state
        .forex_cache
        .set("series:XAUUSD:h1".to_string(), json!({"v": 1}), 60_000);
    state
        .forex_cache
        .set("series:EURUSD:h1".to_string(), json!({"v": 2}), 60_000);
    state
        .forex_cache
        .set("calendar:week:0".to_string(), json!({"v": 3}), 60_000);

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let denied = client
        .delete(format!("{base}/api/desk/cache?key=calendar:week:0"))
        .header("x-forwarded-for", "203.0.113.5")
        .send()
        .await
        .unwrap();
    assert_eq!(denied.status(), reqwest::StatusCode::FORBIDDEN);

    let stats: serde_json::Value = client
        .get(format!("{base}/api/desk/cache"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(stats["size"], 3);

    let del_key: serde_json::Value = client
        .delete(format!("{base}/api/desk/cache?key=calendar:week:0"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(del_key["removed"], 1);
    assert_eq!(del_key["stats"]["size"], 2);

    let del_prefix: serde_json::Value = client
        .delete(format!("{base}/api/desk/cache?prefix=series:"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(del_prefix["removed"], 2);
    assert_eq!(del_prefix["stats"]["size"], 0);
}
