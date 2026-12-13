use axum::http::StatusCode;
use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use futures_util::StreamExt;
use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use tokio::net::TcpListener;

const FREE_TRIAL_ACCOUNT_ID: &str = "urn:prp-account:EVHany1w7hCy";

#[tokio::test]
#[ignore = "hits live Propr Free Trial account (run explicitly with -- --ignored)"]
async fn propr_free_trial_live_execution_roundtrip() {
    let repo_root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../..")
        .canonicalize()
        .unwrap();
    let drizzle_dir = repo_root.join("drizzle");
    let client_dir = repo_root.join("dist/client");
    let public_dir = repo_root.join("public");

    let mut state = AppState::new(
        MainDb::open_in_memory(&drizzle_dir).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        client_dir,
        public_dir,
        repo_root.clone(),
        reqwest::Client::builder()
            .timeout(Duration::from_secs(12))
            .build()
            .unwrap(),
    );
    state.propr_config_path = repo_root.join("data/propr/propr-server-config.json");
    state.propr_ws.set_defaults(state.propr_config_path.clone(), None);

    let app = build_router(Arc::new(state));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let client = reqwest::Client::builder()
        .no_proxy()
        .timeout(Duration::from_secs(15))
        .build()
        .unwrap();

    // 1. Config check (read-only)
    let cfg: Value = client
        .get(format!("http://{addr}/api/propr/config"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    println!("[1] /api/propr/config -> configured={}, env={}, source={}", cfg["configured"], cfg["env"], cfg["source"]);
    assert_eq!(cfg["configured"], true);

    // 2. Account snapshot for Free Trial
    let acc_resp = client
        .get(format!(
            "http://{addr}/api/propr/account?accountId={FREE_TRIAL_ACCOUNT_ID}&force=1"
        ))
        .send()
        .await
        .unwrap();
    let acc_status = acc_resp.status();
    let acc: Value = acc_resp.json().await.unwrap();
    println!(
        "[2] /api/propr/account status={}, body={}",
        acc_status,
        acc,
    );
    assert_eq!(acc_status, StatusCode::OK);
    assert_eq!(acc["selectedAccountId"], FREE_TRIAL_ACCOUNT_ID);
    assert_eq!(acc["selectedAccount"]["slug"], "free-trial");

    // 3. Load Propr catalog & test margin-config for BTCUSD and MSFT (HIP-3)
    let _cat: Value = client
        .get(format!("http://{addr}/api/desk/symbols?source=propr"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();

    let mc_btc: Value = client
        .get(format!(
            "http://{addr}/api/propr/margin-config?accountId={FREE_TRIAL_ACCOUNT_ID}&symbol=BTCUSD"
        ))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    println!("[3a] margin-config BTCUSD -> asset={}, markPrice={}, config={:?}, tradingMeta={:?}, warning={:?}",
        mc_btc["asset"], mc_btc["markPrice"], mc_btc["config"], mc_btc["tradingMeta"], mc_btc["warning"]);

    let mc_msft: Value = client
        .get(format!(
            "http://{addr}/api/propr/margin-config?accountId={FREE_TRIAL_ACCOUNT_ID}&symbol=MSFT"
        ))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    println!("[3b] margin-config MSFT -> asset={}, markPrice={}, config={:?}, tradingMeta={:?}, warning={:?}",
        mc_msft["asset"], mc_msft["markPrice"], mc_msft["config"], mc_msft["tradingMeta"], mc_msft["warning"]);

    // 4. Test /api/propr/stream SSE (wait up to 5s for mark.updated)
    let stream_resp = client
        .get(format!("http://{addr}/api/propr/stream"))
        .send()
        .await
        .unwrap();
    println!("[4] /api/propr/stream status={}", stream_resp.status());
    assert_eq!(stream_resp.status(), StatusCode::OK);
    let mut byte_stream = stream_resp.bytes_stream();
    let mut got_mark_evt = false;
    let deadline = tokio::time::Instant::now() + Duration::from_secs(5);
    while tokio::time::Instant::now() < deadline {
        match tokio::time::timeout(Duration::from_millis(800), byte_stream.next()).await {
            Ok(Some(Ok(chunk))) => {
                let s = String::from_utf8_lossy(&chunk);
                if s.contains("mark.updated") {
                    got_mark_evt = true;
                    println!("[4] Received live mark.updated SSE frame ({} bytes)", s.len());
                    break;
                }
            }
            _ => {}
        }
    }
    println!("[4] got_mark_evt={got_mark_evt}");
    drop(byte_stream);

    // 5. Test PUT /api/propr/margin-config (preserve existing mode/leverage)
    let lev_opt = mc_btc["config"]["leverage"]
        .as_i64()
        .or_else(|| {
            mc_btc["config"]["leverage"]
                .as_str()
                .and_then(|s| s.parse::<i64>().ok())
        });
    if let (Some(mode), Some(lev)) = (mc_btc["config"]["marginMode"].as_str(), lev_opt) {
        let put_mc_resp = client
            .put(format!("http://{addr}/api/propr/margin-config"))
            .json(&json!({
                "accountId": FREE_TRIAL_ACCOUNT_ID,
                "configId": mc_btc["config"]["configId"],
                "symbol": "BTCUSD",
                "marginMode": mode,
                "leverage": lev,
            }))
            .send()
            .await
            .unwrap();
        let put_mc_st = put_mc_resp.status();
        let put_mc_body: Value = put_mc_resp.json().await.unwrap();
        println!("[5] PUT /api/propr/margin-config status={}, body={}", put_mc_st, put_mc_body);
        assert!(put_mc_st.is_success(), "PUT margin-config failed: {put_mc_body}");
    } else {
        panic!("Missing BTC marginMode/leverage in config: {}", mc_btc);
    }

    // 6. Test POST /api/propr/orders (far-OTM limit buy 0.001 BTC @ ~8% below mark) + immediate cancel
    let mark = mc_btc["markPrice"].as_f64().unwrap_or(0.0);
    assert!(mark > 1000.0, "Expected valid BTC markPrice > 1000, got {mark}");
    let limit_px = ((mark * 0.92) / 10.0).round() * 10.0;
    let tp_px = ((mark * 1.05) / 10.0).round() * 10.0;

    let post_resp = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": FREE_TRIAL_ACCOUNT_ID,
            "symbol": "BTCUSD",
            "orderKind": "limit",
            "side": "buy",
            "quantity": 0.001,
            "limitPrice": limit_px,
            "markPrice": mark,
            "timeInForce": "GTC",
            "reduceOnly": false,
            "conditionalLegs": [
                { "kind": "tp", "triggerPrice": tp_px, "quantity": 0.001 }
            ]
        }))
        .send()
        .await
        .unwrap();
    let post_st = post_resp.status();
    let post_body: Value = post_resp.json().await.unwrap();
    println!("[6] POST /api/propr/orders (limit + TP) status={}, body={}", post_st, post_body);

    // 7a. Test single-order cancel (DELETE ?orderId=...) when an open order was returned
    let first_order_id = post_body["orders"][0]["orderId"].as_str().map(str::to_string);
    let mut del_one_ok = true;
    if let Some(ref oid) = first_order_id {
        let del_one_resp = client
            .delete(format!(
                "http://{addr}/api/propr/orders?accountId={FREE_TRIAL_ACCOUNT_ID}&orderId={oid}"
            ))
            .send()
            .await
            .unwrap();
        let del_one_st = del_one_resp.status();
        let del_one_body: Value = del_one_resp.json().await.unwrap();
        println!(
            "[7a] DELETE /api/propr/orders?orderId={oid} status={}, body={}",
            del_one_st, del_one_body
        );
        del_one_ok = del_one_st.is_success();
    }

    // 7. Safety sweep: cancel any remaining open orders on Free Trial regardless of outcome
    let del_resp = client
        .delete(format!(
            "http://{addr}/api/propr/orders?accountId={FREE_TRIAL_ACCOUNT_ID}&all=1"
        ))
        .send()
        .await
        .unwrap();
    let del_st = del_resp.status();
    let del_body: Value = del_resp.json().await.unwrap();
    println!("[7] DELETE /api/propr/orders?all=1 status={}, body={}", del_st, del_body);

    // Verify clean state after cancel
    let acc_after: Value = client
        .get(format!(
            "http://{addr}/api/propr/account?accountId={FREE_TRIAL_ACCOUNT_ID}&force=1"
        ))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    println!(
        "[8] Post-test Free Trial state: balance={}, openPos={}, openOrd={}",
        acc_after["selectedAccount"]["balance"],
        acc_after["openPositions"].as_array().map(|a| a.len()).unwrap_or(0),
        acc_after["openOrders"].as_array().map(|a| a.len()).unwrap_or(0),
    );
    assert_eq!(acc_after["openPositions"].as_array().unwrap().len(), 0);
    assert_eq!(acc_after["openOrders"].as_array().unwrap().len(), 0);

    // Report assertions for any defects caught
    assert!(
        mc_btc["tradingMeta"].is_object(),
        "tradingMeta was null on BTCUSD margin-config (likely Cloudflare 403 on propr.xyz/api/universe/config)"
    );
    assert_eq!(
        mc_msft["asset"].as_str(),
        Some("xyz:MSFT"),
        "MSFT did not resolve to xyz:MSFT!"
    );
    assert!(got_mark_evt, "Expected live mark.updated SSE from /api/propr/stream");
    assert_eq!(post_st, StatusCode::OK, "POST /api/propr/orders failed: {post_body}");
    assert!(del_one_ok, "Single-order DELETE /api/propr/orders?orderId=... failed");
    assert_eq!(del_st, StatusCode::OK, "DELETE /api/propr/orders failed: {del_body}");
    let _ = PathBuf::new();
}
