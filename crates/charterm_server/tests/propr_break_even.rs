use axum::{
    extract::{Path, State},
    routing::{get, post},
    Json, Router,
};
use charterm_server::{
    build_router,
    db::{candle_db::CandleDb, main_db::MainDb},
    propr::{break_even, save_propr_credentials, ProprCredentials},
    state::AppState,
};
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};
use tokio::net::TcpListener;

#[derive(Default)]
struct Broker {
    orders: Vec<Value>,
    writes: Vec<String>,
    funding: f64,
    closed: bool,
    reject: bool,
}
type Shared = Arc<Mutex<Broker>>;
async fn positions(State(b): State<Shared>) -> Json<Value> {
    let b = b.lock().unwrap();
    Json(
        json!({"data":[{"accountId":"acc","positionId":"pos","status":if b.closed {"closed"}else{"open"},
        "asset":"xyz:GOLD","positionSide":"short","quantity":"2","entryPrice":"3565.90","markPrice":"3551.85",
        "cumulativeFunding":b.funding,"cumulativeTradingFees":"1.50"}]}),
    )
}
async fn orders(State(b): State<Shared>) -> Json<Value> {
    Json(json!({"data":b.lock().unwrap().orders}))
}
async fn place(State(b): State<Shared>, Json(batch): Json<Value>) -> Json<Value> {
    let mut b = b.lock().unwrap();
    assert_eq!(batch["orders"].as_array().unwrap().len(), 1);
    let mut order = batch["orders"][0].clone();
    assert_eq!(order["type"], "stop_market");
    assert_eq!(order["reduceOnly"], true);
    assert_eq!(order["side"], "buy");
    order["orderId"] = json!(format!("new-{}", b.writes.len()));
    order["positionId"] = json!("pos");
    order["tradingFeeRate"] = json!("0.0005");
    order["status"] = json!("pending");
    b.writes
        .push(format!("place {}", order["triggerPrice"].as_str().unwrap()));
    if b.reject {
        return Json(json!({"data":[]}));
    }
    b.orders.push(order.clone());
    Json(json!({"data":[order]}))
}
async fn cancel(State(b): State<Shared>, Path(id): Path<String>) -> Json<Value> {
    let mut b = b.lock().unwrap();
    b.writes.push(format!("cancel {id}"));
    b.orders.retain(|o| o["orderId"] != id);
    Json(json!({"ok":true}))
}
async fn serve(router: Router) -> String {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, router).await.unwrap() });
    format!("http://{addr}")
}

#[tokio::test]
async fn funding_worker_only_tightens_confirmed_be_and_keeps_tp() {
    let b = Shared::default();
    b.lock().unwrap().funding = -0.25;
    b.lock().unwrap().orders = vec![
        json!({"type":"take_profit_market","orderId":"tp","positionId":"pos","reduceOnly":true,"status":"pending","asset":"xyz:GOLD"}),
        json!({"type":"stop_market","side":"buy","orderId":"old","positionId":"pos","reduceOnly":true,"status":"pending","asset":"xyz:GOLD","quantity":"2","triggerPrice":"3563.24","tradingFeeRate":"0.0005"}),
    ];
    let upstream = serve(
        Router::new()
            .route("/accounts/acc/positions", get(positions))
            .route("/accounts/acc/orders", get(orders).post(place))
            .route("/accounts/acc/orders/{id}/cancel", post(cancel))
            .with_state(b.clone()),
    )
    .await;
    let tmp = std::env::temp_dir().join(format!(
        "charterm-be-{}-{}",
        std::process::id(),
        chrono::Utc::now().timestamp_micros()
    ));
    std::fs::create_dir(&tmp).unwrap();
    let migrations = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let new_state = || {
        let mut state = AppState::for_test(
            MainDb::open(&tmp, &migrations).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            tmp.clone(),
            tmp.clone(),
            tmp.clone(),
        );
        state.propr_api_base_override = Some(upstream.clone());
        state.propr_config_path = tmp.join(format!("propr-be-mock-{}.json", std::process::id()));
        state
    };
    let state = new_state();
    save_propr_credentials(
        &state,
        &ProprCredentials {
            api_key: "pk_live_test_123456".into(),
            env: "live".into(),
            base_url: upstream.clone(),
            ws_url: "ws://127.0.0.1:1".into(),
            builder_code: None,
            updated_at: None,
        },
    )
    .unwrap();
    let state = Arc::new(state);
    let app = serve(build_router(state.clone())).await;
    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let mut body = json!({"accountId":"acc","positionId":"pos","positionSide":"short","symbol":"XAUUSD","quantity":2,
        "slPrice":3563.24,"markPrice":3551.85,"autoBreakEven":{"funding":-0.25,"entry":3565.90,"rate":0.0005,"watchOnly":false}});
    let url = format!("{app}/api/propr/orders");
    let res = client.put(&url).json(&body).send().await.unwrap();
    assert_eq!(res.status(), 409);
    body["autoBreakEven"]["watchOnly"] = json!(true);
    let res = client.put(&url).json(&body).send().await.unwrap();
    let response: Value = res.json().await.unwrap();
    assert_eq!(response["autoBreakEven"], true, "{response}");
    break_even::tick(&state).await.unwrap();
    assert!(b.lock().unwrap().writes.is_empty());
    // A new runtime re-opens the ledger without any shared in-memory tracking state.
    let state = new_state();
    assert!(break_even::tracked(&state, "live", "acc", "pos"));
    assert!(!break_even::tracked(&state, "beta", "acc", "pos"));
    b.lock().unwrap().funding = -1.25;
    break_even::tick(&state).await.unwrap();
    break_even::tick(&state).await.unwrap();
    assert_eq!(b.lock().unwrap().writes, ["place 3562.74", "cancel old"]);
    assert_eq!(b.lock().unwrap().orders[0]["orderId"], "tp");
    b.lock().unwrap().funding = 0.25;
    break_even::tick(&state).await.unwrap();
    b.lock().unwrap().orders[1]["triggerPrice"] = json!("3556.00");
    b.lock().unwrap().funding = -2.25;
    break_even::tick(&state).await.unwrap();
    assert_eq!(b.lock().unwrap().writes.len(), 2);
    b.lock().unwrap().reject = true;
    b.lock().unwrap().funding = -17.25;
    break_even::tick(&state).await.unwrap();
    assert_eq!(b.lock().unwrap().writes.last().unwrap(), "place 3554.74");
    assert_eq!(b.lock().unwrap().orders[1]["triggerPrice"], "3556.00");
    b.lock().unwrap().closed = true;
    break_even::tick(&state).await.unwrap();
    assert!(!break_even::tracked(&state, "live", "acc", "pos"));
    // A newly confirmed BE must also arm tracking through the regular PUT flow.
    {
        let mut broker = b.lock().unwrap();
        broker.closed = false;
        broker.reject = false;
        broker.funding = -0.25;
        broker.orders.truncate(1);
    }
    body["autoBreakEven"]["watchOnly"] = json!(false);
    let res = client.put(&url).json(&body).send().await.unwrap();
    assert!(res.status().is_success());
    assert!(break_even::tracked(&state, "live", "acc", "pos"));
    assert_eq!(b.lock().unwrap().writes.last().unwrap(), "place 3563.24");
    assert_eq!(b.lock().unwrap().orders[0]["orderId"], "tp");
    drop(state);
    std::fs::remove_dir_all(tmp).unwrap();
}
