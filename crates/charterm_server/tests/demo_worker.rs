use axum::{routing::get, Json, Router};
use charterm_server::{
    build_router,
    db::{candle_db::CandleDb, main_db::MainDb},
    demo,
    market::gate_client::GateRestClient,
    state::AppState,
};
use serde_json::{json, Value};
use std::{
    path::PathBuf,
    sync::{
        atomic::{AtomicI64, Ordering},
        Arc,
    },
    time::Duration,
};
use tokio::net::TcpListener;

const ID: &str = "00112233445566778899aabbccddeeff";

async fn serve(router: Router) -> String {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, router).await.unwrap() });
    format!("http://{addr}")
}

#[tokio::test]
async fn restores_pending_after_restart_then_fills_and_closes_without_browser() {
    let price = Arc::new(AtomicI64::new(3000));
    let bid = price.clone();
    let gate=serve(Router::new().route("/tradfi/symbols/XAUUSD/tickers",get(move||{
 let px=bid.load(Ordering::SeqCst);
 async move{Json(json!({"timestamp":chrono::Utc::now().timestamp_millis(),"data":{
 "status":"open","trade_mode":"4","bid_price":format!("{px}.00"),"ask_price":format!("{px}.10")
 }}))}
 }))).await;
    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let dir = std::env::temp_dir().join(format!(
        "demo-test-{}-{}",
        std::process::id(),
        chrono::Utc::now().timestamp_micros()
    ));
    let create = || {
        let drizzle = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let mut state = AppState::for_test(
            MainDb::open(&dir, &drizzle).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            dir.clone(),
            dir.clone(),
            dir.clone(),
        );
        state.gate_rest = GateRestClient::with_base(client.clone(), gate.clone());
        state.gate_api_base = gate.clone();
        let state = Arc::new(state);
        demo::start(state.clone()).unwrap();
        state
    };
    let state = create();
    let url = format!(
        "{}/api/gate/demo?symbol=XAUUSD",
        serve(build_router(state.clone())).await
    );
    assert_eq!(client.get(&url).send().await.unwrap().status(), 400);
    for _ in 0..30 {
        let data: Value = client
            .get(&url)
            .header("x-demo-id", ID)
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        if data["live"] == true {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    let body = json!({"revision":0,"action":"place","ticket":{"symbol":"XAUUSD","side":"buy","size":10,"limit":299900,"sl":299700,"tp":300100}});
    for expected in [200, 409] {
        let res = client
            .post(&url)
            .header("x-demo-id", ID)
            .json(&body)
            .send()
            .await
            .unwrap();
        assert_eq!(
            res.status().as_u16(),
            expected,
            "{}",
            res.text().await.unwrap()
        );
    }
    state.trigger_shutdown();
    tokio::time::sleep(Duration::from_millis(450)).await;
    price.store(2998, Ordering::SeqCst);
    let restarted = create();
    // No HTTP requests to Charterm beyond this point. Inspect only committed SQLite records.
    let read = || -> Value {
        serde_json::from_str(
            &restarted
                .main_db
                .kv_get(&format!("gate-demo-v2/{ID}"))
                .unwrap()
                .unwrap(),
        )
        .unwrap()
    };
    for _ in 0..40 {
        if read()["positions"][0]["entry"] == 299810 {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    assert_eq!(read()["positions"][0]["fee"], 60);
    price.store(3002, Ordering::SeqCst);
    for _ in 0..40 {
        if read()["history"][0]["reason"] == "TP" {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    let data = read();
    assert_eq!(data["history"][0]["gross"], 3900);
    assert_eq!(data["revision"], 3);
    assert_eq!(data["positions"], json!([]));
    assert_eq!(data["pending"], json!([]));
    restarted.trigger_shutdown();
}
