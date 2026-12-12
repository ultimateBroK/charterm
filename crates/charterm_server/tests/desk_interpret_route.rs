use axum::routing::post;
use axum::{Json, Router};
use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use serde_json::json;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn interpret_validates_payload_calls_llm_and_falls_back_gracefully() {
    let llm_mock = Router::new().route(
        "/v1/chat/completions",
        post(|| async {
            // Return markdown fenced JSON + active tradePlan while preScore coerces signal to wait
            let content = json!({
                "signal": "buy",
                "confidence": "high",
                "headline": "XAUUSD Bullish MTF Alignment",
                "summary": "HTF and LTF structure both point higher from discount.",
                "confluence": [
                    { "layer": "MTF", "stance": "bullish", "note": "H4 & H1 aligned up" },
                    { "layer": "Structure", "stance": "bullish", "note": "Confirmed BOS above 2650" }
                ],
                "reasons": [
                    "Bullish structure with active discount FVG",
                    "Session timing inside NY AM Killzone"
                ],
                "risks": ["Loss of 2635 swing low invalidates"],
                "tradePlan": {
                    "bias": "Long inside discount FVG",
                    "entryZone": "2642-2648",
                    "invalidation": "2635",
                    "targets": ["2670", "2685"]
                }
            });
            Json(json!({
                "choices": [{ "message": { "content": format!("```json\n{}\n```", content) } }]
            }))
        }),
    );
    let llm_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let llm_addr = llm_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(llm_listener, llm_mock).await.unwrap() });

    let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let tmp = std::env::temp_dir();
    let mut state = AppState::for_test(
        MainDb::open_in_memory(&drizzle).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        tmp.clone(),
        tmp.clone(),
        tmp,
    );
    state.interpret_llm_base = Some(format!("http://{llm_addr}"));
    state.interpret_llm_key = Some("test-key".to_string());
    let app = build_router(Arc::new(state));
    let srv = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = srv.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(srv, app).await.unwrap() });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let bad = client
        .post(format!("http://{addr}/api/desk/interpret"))
        .json(&json!({ "symbol": "XAUUSD", "timeframe": "h1", "last": -1.0, "smc": {} }))
        .send()
        .await
        .unwrap();
    assert_eq!(bad.status(), reqwest::StatusCode::BAD_REQUEST);

    // Case A: strong bullish net >= 1.5 + score >= 65 -> buy with active plan & full InterpretSignalResult fields
    let ok = client
        .post(format!("http://{addr}/api/desk/interpret"))
        .json(&json!({
            "symbol": "XAUUSD",
            "timeframe": "h1",
            "last": 2652.5,
            "decimals": 2,
            "trend": "up",
            "locale": "en",
            "smc": {
                "structure": [{ "type": "bos", "direction": "bull", "level": 2650.0 }],
                "fvg": [{ "direction": "bull", "top": 2648.0, "bottom": 2642.0, "mitigated": false }],
                "premiumDiscount": { "zone": "discount", "position": 0.32 },
                "mtf": { "htfTimeframe": "h4", "htfBias": "bullish", "ltfBias": "bullish", "confluence": "aligned_bull" }
            }
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(ok.status(), reqwest::StatusCode::OK);
    let body: serde_json::Value = ok.json().await.unwrap();
    assert_eq!(body["signal"], "buy");
    assert_eq!(body["symbol"], "XAUUSD");
    assert!(body["tierInfo"]["tier"].is_string());
    assert!(body["priceActionScorecard"]["maxPossibleScore"] == 9);
    assert!(body["preScore"]["factors"].is_array());
    assert_eq!(body["fallback"], false);

    // Case B: pre.net >= 1.5 in weak_buy band (score ~60) overrides LLM "buy" to "wait" AND clears active tradePlan targets
    let coerced = client
        .post(format!("http://{addr}/api/desk/interpret"))
        .json(&json!({
            "symbol": "XAUUSD",
            "timeframe": "h1",
            "last": 2652.5,
            "trend": "up",
            "locale": "vi",
            "indicators": {
                "pivot": { "pivot": 2645.0 },
                "sr": { "supports": [2640.0], "resistances": [2660.0] }
            },
            "sessions": { "active": "london" },
            "smc": {
                "structure": [{ "type": "mss", "direction": "bull", "level": 2650.0 }],
                "fvg": [{ "direction": "bull", "mitigated": false }],
                "orderBlocks": [{ "status": "active", "direction": "bull" }],
                "premiumDiscount": { "zone": "premium", "position": 0.72 },
                "mtf": { "htfTimeframe": "h4", "htfBias": "bearish", "ltfBias": "bearish", "confluence": "aligned_bear" }
            }
        }))
        .send()
        .await
        .unwrap()
        .json::<serde_json::Value>()
        .await
        .unwrap();
    assert_eq!(coerced["signal"], "wait");
    assert_eq!(coerced["tradePlan"]["entryZone"], "N/A");
    assert_eq!(coerced["tradePlan"]["invalidation"], "N/A");
    assert_eq!(coerced["tradePlan"]["targets"].as_array().unwrap().len(), 0);

    // Fallback when LLM upstream is unreachable
    let mut state2 = AppState::for_test(
        MainDb::open_in_memory(&drizzle).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        std::env::temp_dir(),
        std::env::temp_dir(),
        std::env::temp_dir(),
    );
    state2.interpret_llm_base = Some("http://127.0.0.1:1".to_string());
    state2.interpret_llm_key = Some("test-key".to_string());
    let app2 = build_router(Arc::new(state2));
    let srv2 = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr2 = srv2.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(srv2, app2).await.unwrap() });

    let fb: serde_json::Value = client
        .post(format!("http://{addr2}/api/desk/interpret"))
        .json(&json!({
            "symbol": "XAUUSD",
            "timeframe": "h1",
            "last": 2652.5,
            "trend": "up",
            "smc": { "structure": [{ "type": "bos", "direction": "bull", "level": 2650.0 }] }
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(fb["fallback"], true);
    assert!(fb["preScore"]["score"].as_i64().is_some());
}
