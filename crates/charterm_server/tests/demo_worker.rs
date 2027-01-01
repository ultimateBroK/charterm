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

#[tokio::test]
async fn futures_demo_uses_isolated_ledger_percentage_fee_and_live_247_quotes() {
    let price = Arc::new(AtomicI64::new(3580));
    let px_ref = price.clone();
    let gate = serve(
        Router::new()
            .route(
                "/futures/usdt/contracts",
                get(|| async {
                    Json(json!([
                        {
                            "name": "XAU_USDT",
                            "contract_type": "metals",
                            "order_price_round": "0.01",
                            "quanto_multiplier": "0.0001",
                            "leverage_min": "1",
                            "leverage_max": "200",
                            "taker_fee_rate": "0.00075",
                            "funding_rate": "0.0001",
                            "funding_interval": 14400,
                            "last_price": "3580.00",
                            "status": "trading",
                            "in_delisting": false
                        },
                        {
                            "name": "OLD_USDT",
                            "contract_type": "",
                            "order_price_round": "0.01",
                            "status": "trading",
                            "in_delisting": true
                        }
                    ]))
                }),
            )
            .route(
                "/futures/usdt/contracts/XAU_USDT",
                get(|| async {
                    Json(json!({
                        "name": "XAU_USDT",
                        "contract_type": "metals",
                        "order_price_round": "0.01",
                        "quanto_multiplier": "0.0001",
                        "leverage_min": "1",
                        "leverage_max": "200",
                        "taker_fee_rate": "0.00075",
                        "funding_rate": "0.0001",
                        "funding_interval": 14400,
                        "last_price": "3580.00",
                        "status": "trading",
                        "in_delisting": false
                    }))
                }),
            )
            .route(
                "/futures/usdt/tickers",
                get(move || {
                    let px = px_ref.load(Ordering::SeqCst);
                    async move {
                        Json(json!([{
                            "contract": "XAU_USDT",
                            "last": format!("{px}.00"),
                            "highest_bid": format!("{px}.00"),
                            "lowest_ask": format!("{px}.10"),
                            "mark_price": format!("{px}.05"),
                            "index_price": format!("{px}.02"),
                            "funding_rate": "0.0001",
                            "high_24h": "3600.00",
                            "low_24h": "3550.00",
                            "change_percentage": "0.50",
                            "change_price": "17.80",
                            "cur_time": chrono::Utc::now().timestamp_millis()
                        }]))
                    }
                }),
            )
            .route(
                "/futures/usdt/candlesticks",
                get(|| async {
                    Json(json!([
                        { "t": 1798812000, "o": "3575.00", "h": "3585.00", "l": "3570.00", "c": "3580.00", "v": 12345 },
                        { "t": 1798815600, "o": "3580.00", "h": "3582.00", "l": "3579.00", "c": "3581.00", "v": 6789 }
                    ]))
                }),
            ),
    )
    .await;

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let dir = std::env::temp_dir().join(format!(
        "demo-futures-test-{}-{}",
        std::process::id(),
        chrono::Utc::now().timestamp_micros()
    ));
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
    let base = serve(build_router(state.clone())).await;

    // 1. Futures catalog filters delisted contracts and marks marketType = perp
    let cat: Value = client
        .get(format!("{base}/api/gate/market?catalog=true&market=futures"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(cat["market"], "futures");
    let syms = cat["symbols"].as_array().unwrap();
    assert_eq!(syms.len(), 1);
    assert_eq!(syms[0]["symbol"], "XAU_USDT");
    assert_eq!(syms[0]["marketType"], "perp");
    assert_eq!(syms[0]["assetClass"], "metal");

    // 2. Series endpoint with source=gate-futures preserves volume
    let series: Value = client
        .get(format!("{base}/api/desk/series?symbol=XAU_USDT&timeframe=h1&source=gate-futures&candlesOnly=1"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(series["source"], "gate-futures");
    assert_eq!(series["candle"]["data"][0]["volume"], 12345.0);

    // 3. Demo futures snapshot & order placement charges percentage taker fee and isolates from CFD ledger
    let url = format!("{base}/api/gate/demo?symbol=XAU_USDT&market=futures");
    let mut snap = Value::Null;
    for _ in 0..30 {
        snap = client
            .get(&url)
            .header("x-demo-id", ID)
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        if snap["live"] == true {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    assert_eq!(snap["market"], "futures");
    assert_eq!(snap["live"], true);
    assert_eq!(snap["spec"]["feePct"], true);
    assert_eq!(snap["quote"]["fundingRate"], 0.0001);

    let place: Value = client
        .post(&url)
        .header("x-demo-id", ID)
        .json(&json!({
            "revision": snap["account"]["revision"],
            "action": "place",
            "ticket": { "symbol": "XAU_USDT", "side": "buy", "size": 100, "sl": null, "tp": null, "limit": null }
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    // 1.00 oz at 3580.10 -> notional $3580.10 * 0.075% = $2.69 (269 cents)
    assert_eq!(place["account"]["positions"][0]["entry"], 358010);
    assert_eq!(place["account"]["positions"][0]["fee"], 269);

    // 3b. Subsequent ticks on an open Futures position must NOT bump revision (prevents HTTP 409 "changed")
    let rev_after_place = place["account"]["revision"].as_u64().unwrap();
    tokio::time::sleep(Duration::from_millis(1300)).await;
    let snap_later: Value = client
        .get(&url)
        .header("x-demo-id", ID)
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(snap_later["account"]["revision"].as_u64().unwrap(), rev_after_place);

    // 4. CFD ledger for the exact same x-demo-id must remain untouched (0 positions, rev 0)
    let cfd_snap: Value = client
        .get(format!("{base}/api/gate/demo?symbol=XAUUSD"))
        .header("x-demo-id", ID)
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(cfd_snap["market"], "cfd");
    assert_eq!(cfd_snap["account"]["revision"], 0);
    assert_eq!(cfd_snap["account"]["positions"], json!([]));

    state.trigger_shutdown();
}
