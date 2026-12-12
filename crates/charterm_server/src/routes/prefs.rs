use crate::http::guard::{api_error, forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::state::AppState;
use axum::extract::State;
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::{Deserialize, Serialize};
use std::sync::Arc;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PrefsUpdateBody {
    pub symbols: Option<Vec<String>>,
    pub data_source: Option<String>,
}

const WATCHLIST_PREF_KEY: &str = "desk:watchlist:symbols";
const DATA_SOURCE_PREF_KEY: &str = "desk:dataSource";
const MAX_WATCHLIST: usize = 8;

const FOREX_PAIRS: &[&str] = &[
    "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD",
    "EURGBP", "EURJPY", "GBPJPY", "XAUUSD", "XAGUSD", "EURCHF", "GBPCHF",
    "AUDJPY", "CADJPY", "CADCHF", "GBPAUD", "GBPNZD", "XTIUSD", "XBRUSD",
    "BTCUSD", "ETHUSD", "NAS100", "US30", "US500", "GER40", "UK100",
    "JPN225", "USIDX",
];

fn resolve_forex_symbol(input: &str) -> Option<&'static str> {
    let raw = input.trim();
    if raw.is_empty() {
        return None;
    }
    let upper: String = raw
        .to_uppercase()
        .chars()
        .filter(|c| !matches!(c, ' ' | '/' | '_' | '-'))
        .collect();
    if let Some(&exact) = FOREX_PAIRS.iter().find(|&&s| s == upper) {
        return Some(exact);
    }
    let lower = raw.to_lowercase();
    match lower.as_str() {
        "xauusd" | "gold" | "xau" | "xau/usd" | "vàng" | "vang" | "giá vàng" | "gia vang" => return Some("XAUUSD"),
        "xagusd" | "silver" | "xag" | "bạc" | "bac" | "giá bạc" | "gia bac" => return Some("XAGUSD"),
        "btcusd" | "bitcoin" | "btc" | "btc/usd" => return Some("BTCUSD"),
        "ethusd" | "ethereum" | "eth" | "eth/usd" => return Some("ETHUSD"),
        "usidx" | "dxy" | "usdx" | "dollarindex" | "usd/index" | "đô" | "do" | "đồng đô" | "dong do" => return Some("USIDX"),
        "dầu" | "dau" | "dầu thô" | "dau tho" | "oil" | "wti" => return Some("XTIUSD"),
        "brent" => return Some("XBRUSD"),
        _ => {}
    }
    if upper.starts_with("GOLD") || upper.starts_with("XAU") {
        return Some("XAUUSD");
    }
    if upper.starts_with("SILVER") || upper.starts_with("XAG") {
        return Some("XAGUSD");
    }
    if upper.starts_with("BITCOIN") || upper.starts_with("BTC") {
        return Some("BTCUSD");
    }
    if upper.starts_with("ETHEREUM") || upper.starts_with("ETH") {
        return Some("ETHUSD");
    }
    if let Some(&prefix_hit) = FOREX_PAIRS.iter().find(|&&sym| upper.starts_with(sym)) {
        return Some(prefix_hit);
    }
    None
}

fn normalize_symbols(input: &[String]) -> Vec<String> {
    let mut out = Vec::<String>::new();
    for raw in input {
        for part in raw.split(|c: char| c == ',' || c == ';' || c.is_whitespace()) {
            if let Some(sym) = resolve_forex_symbol(part) {
                if !out.iter().any(|s| s == sym) {
                    out.push(sym.to_string());
                }
                if out.len() >= MAX_WATCHLIST {
                    return out;
                }
            }
        }
    }
    out
}

fn is_valid_source(s: &str) -> bool {
    matches!(s, "gate" | "mt5" | "propr")
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StoredWatchlist {
    symbols: Vec<String>,
    updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StoredDataSource {
    data_source: String,
    updated_at: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct DeskPrefsPayload {
    symbols: Vec<String>,
    updated_at: String,
    data_source: String,
}

fn epoch_iso() -> &'static str {
    "1970-01-01T00:00:00.000Z"
}

fn load_desk_prefs(state: &AppState) -> DeskPrefsPayload {
    let (symbols, w_ts) = state
        .main_db
        .kv_get(WATCHLIST_PREF_KEY)
        .ok()
        .flatten()
        .and_then(|raw| serde_json::from_str::<StoredWatchlist>(&raw).ok())
        .map(|w| {
            let norm = normalize_symbols(&w.symbols);
            let syms = if norm.is_empty() {
                vec!["XAUUSD".to_string()]
            } else {
                norm
            };
            (syms, w.updated_at)
        })
        .unwrap_or_else(|| (vec!["XAUUSD".to_string()], epoch_iso().to_string()));

    let (data_source, ds_ts) = state
        .main_db
        .kv_get(DATA_SOURCE_PREF_KEY)
        .ok()
        .flatten()
        .and_then(|raw| serde_json::from_str::<StoredDataSource>(&raw).ok())
        .map(|d| {
            let src = if is_valid_source(&d.data_source) {
                d.data_source
            } else {
                "gate".to_string()
            };
            (src, d.updated_at)
        })
        .unwrap_or_else(|| ("gate".to_string(), epoch_iso().to_string()));

    let updated_at = if w_ts > ds_ts { w_ts } else { ds_ts };
    DeskPrefsPayload {
        symbols,
        updated_at,
        data_source,
    }
}

fn no_store_json<T: Serialize>(status: StatusCode, payload: &T) -> Response {
    let mut res = (status, Json(payload)).into_response();
    let h = res.headers_mut();
    h.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("no-store, no-cache, must-revalidate, max-age=0"),
    );
    h.insert(header::PRAGMA, HeaderValue::from_static("no-cache"));
    res
}

pub async fn get_prefs(State(state): State<Arc<AppState>>) -> Response {
    let prefs = load_desk_prefs(&state);
    no_store_json(StatusCode::OK, &prefs)
}

pub async fn update_prefs(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Json(body): Json<PrefsUpdateBody>,
) -> Response {
    let auth = verify_lan_access_req(&headers, peer_ip);
    if !auth.authorized {
        return forbidden_response(auth.reason.as_deref());
    }
    if body.symbols.is_none() && body.data_source.is_none() {
        return api_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION",
            "Provide symbols and/or dataSource",
        );
    }

    let now_iso = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
    if let Some(syms) = body.symbols {
        let normalized = normalize_symbols(&syms);
        if normalized.is_empty() {
            return no_store_json(
                StatusCode::BAD_REQUEST,
                &serde_json::json!({ "error": "At least one valid symbol required", "code": "VALIDATION" }),
            );
        }
        let stored = StoredWatchlist {
            symbols: normalized,
            updated_at: now_iso.clone(),
        };
        if let Ok(json_str) = serde_json::to_string(&stored) {
            if let Err(e) = state.main_db.kv_set(WATCHLIST_PREF_KEY, &json_str, &now_iso) {
                return api_error(StatusCode::INTERNAL_SERVER_ERROR, "PREFS_ERROR", &e);
            }
        }
    }

    if let Some(ds) = body.data_source {
        if !is_valid_source(&ds) {
            return no_store_json(
                StatusCode::BAD_REQUEST,
                &serde_json::json!({
                    "error": "dataSource must be 'gate', 'mt5', or 'propr'",
                    "code": "VALIDATION"
                }),
            );
        }
        let stored = StoredDataSource {
            data_source: ds,
            updated_at: now_iso.clone(),
        };
        if let Ok(json_str) = serde_json::to_string(&stored) {
            if let Err(e) = state.main_db.kv_set(DATA_SOURCE_PREF_KEY, &json_str, &now_iso) {
                return api_error(StatusCode::INTERNAL_SERVER_ERROR, "PREFS_ERROR", &e);
            }
        }
    }

    let prefs = load_desk_prefs(&state);
    no_store_json(StatusCode::OK, &prefs)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::candle_db::CandleDb;
    use crate::db::main_db::MainDb;
    use crate::state::GzipLruCache;
    use parking_lot::Mutex;
    use serde_json::json;
    use std::path::Path;
    use tokio::net::TcpListener;

    async fn spawn_server() -> String {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let state = Arc::new(AppState {
            main_db: MainDb::open_in_memory(&drizzle_dir).unwrap(),
            candle_db: CandleDb::open_in_memory().unwrap(),
            client_dir: std::env::temp_dir(),
            public_dir: std::env::temp_dir(),
            gzip_cache: Mutex::new(GzipLruCache::new()),
            http: reqwest::Client::new(),
        });
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            axum::serve(listener, crate::build_router(state)).await.unwrap();
        });
        format!("http://{}", addr)
    }

    #[tokio::test]
    async fn test_prefs_validation_and_persistence() {
        let base = spawn_server().await;
        let client = reqwest::Client::builder().no_proxy().build().unwrap();

        let res = client.get(format!("{}/api/desk/prefs", base)).send().await.unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        assert!(res.headers().get("cache-control").unwrap().to_str().unwrap().contains("no-store"));
        let def: serde_json::Value = res.json().await.unwrap();
        assert_eq!(def["symbols"], json!(["XAUUSD"]));
        assert_eq!(def["dataSource"], "gate");

        let bad_ds = client
            .put(format!("{}/api/desk/prefs", base))
            .json(&json!({ "dataSource": "binance" }))
            .send()
            .await
            .unwrap();
        assert_eq!(bad_ds.status(), StatusCode::BAD_REQUEST);

        let blocked = client
            .post(format!("{}/api/desk/prefs", base))
            .header("x-forwarded-for", "1.1.1.1")
            .json(&json!({ "dataSource": "mt5" }))
            .send()
            .await
            .unwrap();
        assert_eq!(blocked.status(), StatusCode::FORBIDDEN);

        let put_ok: serde_json::Value = client
            .put(format!("{}/api/desk/prefs", base))
            .json(&json!({
                "symbols": ["gold", "EURUSD.pro", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "NZDUSD", "XAGUSD", "BTCUSD"],
                "dataSource": "mt5"
            }))
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        let syms = put_ok["symbols"].as_array().unwrap();
        assert_eq!(syms.len(), 8);
        assert_eq!(syms[0], "XAUUSD");
        assert_eq!(syms[1], "EURUSD");
        assert_eq!(put_ok["dataSource"], "mt5");
    }
}
