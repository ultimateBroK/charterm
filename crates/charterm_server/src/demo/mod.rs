mod engine;
use crate::market::catalog::{tradfi_contracts, SourceSymbolItem};
use crate::{
    gate::{gate_signed_get, load_gate_credentials},
    http::guard::{api_error, forbidden_response, verify_lan_access_req, OptionalPeerIp},
    state::AppState,
};
use axum::{
    extract::{Query, State},
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use chrono::Utc;
use engine::*;
use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    collections::{HashMap, HashSet},
    sync::Arc,
    time::Duration,
};

const PREFIX: &str = "gate-demo-v2/";
#[derive(Default)]
pub struct Runtime {
    catalog: Arc<Vec<SourceSymbolItem>>,
    catalog_refresh: Arc<tokio::sync::Mutex<i64>>,
    failures: HashSet<String>,
    specs: HashMap<String, Spec>,
    quotes: HashMap<String, Quote>,
    watched: HashMap<String, i64>,
    active: HashMap<String, HashSet<String>>,
}
#[derive(Deserialize)]
pub struct Request {
    symbol: String,
}
#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "lowercase")]
pub enum Action {
    Place {
        ticket: Ticket,
    },
    Close {
        id: i64,
    },
    #[serde(rename = "partial_close")]
    PartialClose {
        id: i64,
        size: i64,
    },
    #[serde(rename = "close_all")]
    CloseAll,
    Cancel {
        id: i64,
    },
    #[serde(rename = "cancel_all")]
    CancelAll,
    Modify {
        id: i64,
        sl: Option<i64>,
        tp: Option<i64>,
        limit: Option<i64>,
    },
    Leverage {
        leverage: f64,
    },
    Balance {
        balance: i64,
    },
    #[serde(rename = "clear_history")]
    ClearHistory {
        keep_balance: bool,
    },
    Reset {
        initial: i64,
        leverage: f64,
    },
}
#[derive(Deserialize)]
pub struct Command {
    revision: u64,
    #[serde(flatten)]
    action: Action,
}

// Separate from the normal Terminal catalog (which merges spot tickers),
// keeping only canonical base CFD contracts — leverage is selected per symbol
// inside the order ticket instead of listing XAUUSD20/50/100/200/1000 duplicates.
pub(crate) async fn catalog(state: &AppState) -> Arc<Vec<SourceSymbolItem>> {
    let refresh = state.demo.lock().catalog_refresh.clone();
    let mut next = refresh.lock().await;
    let now = Utc::now().timestamp_millis();
    if now >= *next {
        *next = now + 30000;
        let url = format!(
            "{}/tradfi/symbols",
            state.gate_api_base.trim_end_matches('/')
        );
        if let Ok(res) = state
            .http
            .get(url)
            .timeout(Duration::from_secs(4))
            .send()
            .await
        {
            if let Ok(v) = res.json::<Value>().await {
                if let Some(rows) = v["data"]["list"].as_array() {
                    let mut items = tradfi_contracts(rows, false);
                    items.retain(|r| valid_symbol(&r.symbol));
                    if !items.is_empty() {
                        *next = now + 900000;
                        if let Ok(raw) = serde_json::to_string(&items) {
                            let _ = state.main_db.kv_set(
                                "demo-catalog-v2",
                                &raw,
                                &Utc::now().to_rfc3339(),
                            );
                        }
                        state.demo.lock().catalog = Arc::new(items);
                    }
                }
            }
        }
    }
    state.demo.lock().catalog.clone()
}

pub(crate) async fn instrument(state: &AppState, s: &str) -> Option<SourceSymbolItem> {
    if !valid_symbol(s) {
        return None;
    }
    catalog(state).await.iter().find(|r| r.symbol == s).cloned()
}

fn read(state: &AppState, key: &str) -> Result<Account, &'static str> {
    match state.main_db.kv_get(key).map_err(|_| "storage")? {
        Some(v) => serde_json::from_str(&v).map_err(|_| "storage"),
        None => Ok(Account::new()),
    }
}
impl Runtime {
    fn save(&mut self, state: &AppState, key: &str, a: &mut Account) -> Result<(), &'static str> {
        a.revision += 1;
        let raw = serde_json::to_string(a).map_err(|_| "storage")?;
        // One SQLite statement. A failed write must leave the previous ledger intact.
        state
            .main_db
            .with_conn(|db| {
                db.execute(
                    "INSERT INTO kv(key,value,updated_at) VALUES(?1,?2,?3)
            ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at",
                    rusqlite::params![key, raw, Utc::now().to_rfc3339()],
                )
                .map_err(|e| e.to_string())
            })
            .map_err(|_| "storage")?;
        if !a.positions.is_empty() || !a.pending.is_empty() {
            self.active.insert(key.into(), a.symbols());
        } else {
            self.active.remove(key);
        }
        Ok(())
    }
    fn spec(&self, s: &str) -> Option<Spec> {
        let mut spec = self
            .specs
            .get(s)
            .cloned()
            .or_else(|| BASELINE.contains(&s).then(|| Spec::baseline(s)))?;
        if spec.currency != "USD" {
            if let Some(fx) = self.quotes.get(s).and_then(|q| q.fx) {
                spec.fx = fx;
            }
        }
        spec.max = spec.demo_max();
        Some(spec)
    }
    fn book(&self, a: &Account) -> Book {
        a.symbols()
            .into_iter()
            .filter_map(|s| {
                let spec = self.spec(&s)?;
                let q = self.quotes.get(&s).cloned();
                Some((s, (spec, q)))
            })
            .collect()
    }
    fn advance(
        &mut self,
        state: &AppState,
        key: &str,
        a: &mut Account,
        now: i64,
    ) -> Result<(), &'static str> {
        if a.match_book(&self.book(a), now) {
            self.save(state, key, a)?
        }
        Ok(())
    }
    fn handle(
        &mut self,
        state: &AppState,
        key: &str,
        symbol: &str,
        cmd: Option<Command>,
        now: i64,
    ) -> Result<Value, &'static str> {
        let mut a = read(state, key)?;
        self.advance(state, key, &mut a, now)?;
        let s = symbol.to_owned();
        if !valid_symbol(&s)
            || (!BASELINE.contains(&s.as_str())
                && !self.catalog.iter().any(|r| r.symbol == s)
                && !a.symbols().contains(&s))
        {
            return Err("symbol");
        }
        self.watched.insert(s.clone(), now);
        let spec = self.spec(&s).ok_or(if self.failures.contains(&s) {
            "contract"
        } else {
            "loading"
        })?;
        let mut book = self.book(&a);
        book.insert(s.clone(), (spec.clone(), self.quotes.get(&s).cloned()));
        if let Some(cmd) = cmd {
            if cmd.revision != a.revision {
                return Err("changed");
            }
            match cmd.action {
                Action::Place { ticket } => {
                    if ticket.symbol != s {
                        return Err("symbol");
                    }
                    a.submit(ticket, &book, now)?
                }
                Action::Close { id } => {
                    let p = a
                        .positions
                        .iter()
                        .find(|p| p.order.id == id)
                        .ok_or("changed")?;
                    let (contract, quote) = book.get(&p.order.t.symbol).ok_or("unavailable")?;
                    a.close(id, quote.as_ref().ok_or("unavailable")?, contract, now)?
                }
                Action::PartialClose { id, size } => {
                    let p = a
                        .positions
                        .iter()
                        .find(|p| p.order.id == id)
                        .ok_or("changed")?;
                    let (contract, quote) = book.get(&p.order.t.symbol).ok_or("unavailable")?;
                    a.partial_close(id, size, quote.as_ref().ok_or("unavailable")?, contract, now)?
                }
                Action::CloseAll => {
                    a.close_all(&book, now)?;
                }
                Action::Modify { id, sl, tp, limit } => a.modify(id, sl, tp, limit, &book, now)?,
                Action::Leverage { leverage } => {
                    if !spec.leverages.contains(&leverage) || a.symbols().contains(&s) {
                        return Err("leverage");
                    }
                    a.settings.insert(s.clone(), leverage);
                }
                Action::Cancel { id } => {
                    let i = a.pending.iter().position(|o| o.id == id).ok_or("changed")?;
                    a.pending.remove(i);
                }
                Action::CancelAll => {
                    if a.pending.is_empty() {
                        return Err("changed");
                    }
                    a.cancel_all();
                }
                Action::Balance { balance } => a.set_balance(balance, &book)?,
                Action::ClearHistory { keep_balance } => a.clear_history(keep_balance, &book)?,
                Action::Reset { initial, leverage } => {
                    if !(1..=100_000_000_000).contains(&initial)
                        || !spec.leverages.contains(&leverage)
                    {
                        return Err("invalid");
                    }
                    a = Account {
                        revision: a.revision,
                        initial,
                        settings: HashMap::from([(s.clone(), leverage)]),
                        ..Account::new()
                    };
                }
            }
            a.match_book(&book, now);
            self.save(state, key, &mut a)?;
        }
        let q = self.quotes.get(&s);
        let marks: HashMap<_, _> = a
            .positions
            .iter()
            .filter_map(|p| {
                let (contract, quote) = book.get(&p.order.t.symbol)?;
                let q = quote.as_ref()?;
                let mark = json!({
                    "gross":p.gross(q,contract),
                    "exit":q.entry(!p.order.t.buy()),
                    "live":q.live(now)
                });
                Some((p.order.id, mark))
            })
            .collect();
        let specs: HashMap<_, _> = book
            .iter()
            .map(|(sym, (contract, _))| (sym.clone(), contract))
            .collect();
        Ok(
            json!({"account":a,"marks":marks,"totals":a.portfolio(&book),"quote":q,"spec":spec,"specs":specs,"live":q.is_some_and(|q|q.live(now)),"now":now}),
        )
    }
}

async fn respond(
    state: &AppState,
    peer: OptionalPeerIp,
    headers: HeaderMap,
    req: Request,
    cmd: Option<Command>,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(None);
    }
    let id = headers
        .get("x-demo-id")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    if id.len() != 32 || !id.bytes().all(|c| c.is_ascii_hexdigit()) {
        return api_error(StatusCode::BAD_REQUEST, "invalid", "Missing demo ID");
    }
    if !BASELINE.contains(&req.symbol.as_str()) && valid_symbol(&req.symbol) {
        catalog(state).await;
    }
    let key = format!("{PREFIX}{}", id.to_ascii_lowercase());
    let result =
        state
            .demo
            .lock()
            .handle(state, &key, &req.symbol, cmd, Utc::now().timestamp_millis());
    match result {
        Ok(data) => ([(header::CACHE_CONTROL, "no-store")], Json(data)).into_response(),
        Err(code) => (
            if code == "storage" {
                StatusCode::INTERNAL_SERVER_ERROR
            } else {
                StatusCode::CONFLICT
            },
            Json(json!({"error":code})),
        )
            .into_response(),
    }
}
pub async fn snapshot(
    State(state): State<Arc<AppState>>,
    peer: OptionalPeerIp,
    headers: HeaderMap,
    Query(req): Query<Request>,
) -> Response {
    respond(&state, peer, headers, req, None).await
}
pub async fn submit(
    State(state): State<Arc<AppState>>,
    peer: OptionalPeerIp,
    headers: HeaderMap,
    Query(req): Query<Request>,
    Json(cmd): Json<Command>,
) -> Response {
    respond(&state, peer, headers, req, Some(cmd)).await
}

async fn update_specs(state: &AppState, symbols: Vec<String>) {
    let mut failed: HashSet<_> = symbols.iter().cloned().collect();
    fetch_specs(state, &symbols, &mut failed).await;
    let mut rt = state.demo.lock();
    for symbol in symbols {
        rt.failures.remove(&symbol);
    }
    rt.failures.extend(failed);
}
async fn fetch_specs(state: &AppState, symbols: &[String], failed: &mut HashSet<String>) {
    let (Some(creds), _) = load_gate_credentials(state) else {
        return;
    };
    let Ok(v) = gate_signed_get(
        state,
        "/tradfi/symbols/detail",
        &format!("symbols={}", symbols.join(",")),
        &creds,
    )
    .await
    else {
        return;
    };
    let now = Utc::now().timestamp_millis();
    for item in v["data"]["list"].as_array().into_iter().flatten() {
        if let Some(spec) = Spec::parse(item, now) {
            if !failed.remove(&spec.symbol) {
                continue;
            }
            if let Ok(raw) = serde_json::to_string(&spec) {
                let _ = state.main_db.kv_set(
                    &format!("demo-contract/{}", spec.symbol),
                    &raw,
                    &Utc::now().to_rfc3339(),
                );
            }
            state.demo.lock().specs.insert(spec.symbol.clone(), spec);
        }
    }
}

async fn tick(state: &AppState, s: &str) {
    let Some(spec) = state.demo.lock().spec(s) else {
        return;
    };
    let quote = state
        .gate_rest
        .fetch_tradfi_ticker(s)
        .await
        .ok()
        .and_then(|v| Quote::parse(s, &v, spec.digits as usize));
    let now = Utc::now().timestamp_millis();
    let mut rt = state.demo.lock();
    if let Some(q) = quote {
        if rt.quotes.get(s).is_none_or(|old| q.at >= old.at) {
            rt.quotes.insert(s.into(), q);
        }
    }
    let keys: Vec<_> = rt
        .active
        .iter()
        .filter(|(_, symbols)| symbols.contains(s))
        .map(|(k, _)| k.clone())
        .collect();
    for key in keys {
        if read(state, &key)
            .and_then(|mut a| rt.advance(state, &key, &mut a, now))
            .is_err()
        {
            eprintln!("Demo ledger unavailable");
        }
    }
}

pub fn start(state: Arc<AppState>) -> Result<(), String> {
    // Restore subscriptions from SQLite before accepting requests. Network
    // operations are outside the lock shared by matching and HTTP mutations.
    if let Some(raw) = state.main_db.kv_get("demo-catalog-v2")? {
        if let Ok(mut items) = serde_json::from_str::<Vec<SourceSymbolItem>>(&raw) {
            items.retain(|r| valid_symbol(&r.symbol));
            state.demo.lock().catalog = Arc::new(items);
        }
    }
    for (_, raw) in state.main_db.kv_list("demo-contract/")? {
        if let Ok(spec) = serde_json::from_str::<Spec>(&raw) {
            state.demo.lock().specs.insert(spec.symbol.clone(), spec);
        }
    }
    for (key, raw) in state.main_db.kv_list(PREFIX)? {
        let Ok(a) = serde_json::from_str::<Account>(&raw) else {
            eprintln!("Unreadable demo ledger, skipping automatic processing");
            continue;
        };
        let symbols: HashSet<_> = a
            .symbols()
            .into_iter()
            .filter(|s| valid_symbol(s))
            .collect();
        if !symbols.is_empty() {
            state.demo.lock().active.insert(key, symbols);
        }
    }
    let mut shutdown = state.subscribe_shutdown();
    tokio::spawn(async move {
        let mut refresh: HashMap<String, i64> = HashMap::new();
        let mut next_batch = 0;
        let mut last = HashMap::new();
        loop {
            tokio::select! {
                _=shutdown.changed()=>break,
                _=tokio::time::sleep(Duration::from_millis(250))=>{}
            }
            let now = Utc::now().timestamp_millis();
            let symbols: HashSet<_> = {
                let mut rt = state.demo.lock();
                rt.watched.retain(|_, at| now - *at < 10000);
                rt.active
                    .values()
                    .flatten()
                    .chain(rt.watched.keys())
                    .cloned()
                    .collect()
            };
            if symbols.is_empty() {
                continue;
            }
            if now >= next_batch {
                // Gate accepts up to ten contracts per signed request. A newly
                // selected symbol must not wait for another symbol's refresh.
                let batch: Vec<_> = symbols
                    .iter()
                    .filter(|s| now >= *refresh.get(*s).unwrap_or(&0))
                    .take(10)
                    .cloned()
                    .collect();
                if !batch.is_empty() {
                    next_batch = now + 600;
                    let rt = state.demo.lock();
                    for s in &batch {
                        let ttl = match rt.specs.get(s) {
                            Some(spec) if !rt.failures.contains(s) && spec.currency == "USD" => {
                                900000
                            }
                            Some(_) => 30000,
                            None => 10000,
                        };
                        refresh.insert(s.clone(), now + ttl);
                    }
                    drop(rt);
                    let state = state.clone();
                    tokio::spawn(async move {
                        update_specs(&state, batch).await;
                    });
                }
            }
            let mut tasks = tokio::task::JoinSet::new();
            for s in symbols {
                let delay = if state.demo.lock().quotes.get(&s).is_some_and(|q| !q.open) {
                    10000
                } else {
                    1000
                };
                if now - last.get(&s).copied().unwrap_or(0) < delay {
                    continue;
                }
                last.insert(s.clone(), now);
                let state = state.clone();
                tasks.spawn(async move {
                    tick(&state, &s).await;
                });
            }
            while let Some(result) = tasks.join_next().await {
                if result.is_err() {
                    eprintln!("Demo tick failed");
                }
            }
        }
    });
    Ok(())
}
