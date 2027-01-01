mod engine;
use crate::market::catalog::{futures_contracts, tradfi_contracts, SourceSymbolItem};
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

const CFD_PREFIX: &str = "gate-demo-v2/";
const FUTURES_PREFIX: &str = "gate-demo-futures-v1/";
const CFD_CATALOG_KEY: &str = "demo-catalog-v2";
const FUTURES_CATALOG_KEY: &str = "demo-futures-catalog-v1";
const CFD_CONTRACT_PREFIX: &str = "demo-contract/";
const FUTURES_CONTRACT_PREFIX: &str = "demo-futures-contract/";

fn ledger_prefix(market: DemoMarket) -> &'static str {
    match market {
        DemoMarket::Cfd => CFD_PREFIX,
        DemoMarket::Futures => FUTURES_PREFIX,
    }
}

fn contract_prefix(market: DemoMarket) -> &'static str {
    match market {
        DemoMarket::Cfd => CFD_CONTRACT_PREFIX,
        DemoMarket::Futures => FUTURES_CONTRACT_PREFIX,
    }
}

#[derive(Default)]
struct MarketState {
    catalog: Arc<Vec<SourceSymbolItem>>,
    catalog_refresh: Arc<tokio::sync::Mutex<i64>>,
    failures: HashSet<String>,
    specs: HashMap<String, Spec>,
    quotes: HashMap<String, Quote>,
    watched: HashMap<String, i64>,
    active: HashMap<String, HashSet<String>>,
}

#[derive(Default)]
pub struct Runtime {
    cfd: MarketState,
    futures: MarketState,
}

impl Runtime {
    fn market_state(&self, market: DemoMarket) -> &MarketState {
        match market {
            DemoMarket::Cfd => &self.cfd,
            DemoMarket::Futures => &self.futures,
        }
    }

    fn market_state_mut(&mut self, market: DemoMarket) -> &mut MarketState {
        match market {
            DemoMarket::Cfd => &mut self.cfd,
            DemoMarket::Futures => &mut self.futures,
        }
    }
}

#[derive(Deserialize)]
pub struct Request {
    symbol: String,
    #[serde(default)]
    market: Option<String>,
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
    let refresh = state.demo.lock().cfd.catalog_refresh.clone();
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
                                CFD_CATALOG_KEY,
                                &raw,
                                &Utc::now().to_rfc3339(),
                            );
                        }
                        state.demo.lock().cfd.catalog = Arc::new(items);
                    }
                }
            }
        }
    }
    state.demo.lock().cfd.catalog.clone()
}

pub(crate) async fn futures_catalog(state: &AppState) -> Arc<Vec<SourceSymbolItem>> {
    let refresh = state.demo.lock().futures.catalog_refresh.clone();
    let mut next = refresh.lock().await;
    let now = Utc::now().timestamp_millis();
    if now >= *next {
        *next = now + 30000;
        if let Ok(rows) = state.gate_rest.fetch_futures_contracts().await {
            let mut items = futures_contracts(&rows);
            items.retain(|r| valid_futures_symbol(&r.symbol));
            if !items.is_empty() {
                *next = now + 900000;
                if let Ok(raw) = serde_json::to_string(&items) {
                    let _ = state.main_db.kv_set(
                        FUTURES_CATALOG_KEY,
                        &raw,
                        &Utc::now().to_rfc3339(),
                    );
                }
                state.demo.lock().futures.catalog = Arc::new(items);
            }
        }
    }
    state.demo.lock().futures.catalog.clone()
}

pub(crate) async fn instrument(state: &AppState, s: &str) -> Option<SourceSymbolItem> {
    if !valid_symbol(s) {
        return None;
    }
    catalog(state).await.iter().find(|r| r.symbol == s).cloned()
}

pub(crate) async fn futures_instrument(state: &AppState, s: &str) -> Option<SourceSymbolItem> {
    if !valid_futures_symbol(s) {
        return None;
    }
    futures_catalog(state)
        .await
        .iter()
        .find(|r| r.symbol == s)
        .cloned()
}

fn read(state: &AppState, key: &str) -> Result<Account, &'static str> {
    match state.main_db.kv_get(key).map_err(|_| "storage")? {
        Some(v) => serde_json::from_str(&v).map_err(|_| "storage"),
        None => Ok(Account::new()),
    }
}

impl MarketState {
    fn save(
        &mut self,
        state: &AppState,
        key: &str,
        a: &mut Account,
    ) -> Result<(), &'static str> {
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

    fn spec(&self, market: DemoMarket, s: &str) -> Option<Spec> {
        let mut spec = self.specs.get(s).cloned().or_else(|| match market {
            DemoMarket::Cfd => BASELINE.contains(&s).then(|| Spec::baseline(s)),
            DemoMarket::Futures => BASELINE_FUTURES
                .contains(&s)
                .then(|| Spec::baseline_futures(s)),
        })?;
        if market == DemoMarket::Cfd && spec.currency != "USD" {
            if let Some(fx) = self.quotes.get(s).and_then(|q| q.fx) {
                spec.fx = fx;
            }
        }
        spec.max = spec.demo_max();
        Some(spec)
    }

    fn book(&self, market: DemoMarket, a: &Account) -> Book {
        a.symbols()
            .into_iter()
            .filter_map(|s| {
                let spec = self.spec(market, &s)?;
                let q = self.quotes.get(&s).cloned();
                Some((s, (spec, q)))
            })
            .collect()
    }

    fn advance(
        &mut self,
        state: &AppState,
        market: DemoMarket,
        key: &str,
        a: &mut Account,
        now: i64,
    ) -> Result<(), &'static str> {
        if a.match_book(&self.book(market, a), now) {
            self.save(state, key, a)?
        }
        Ok(())
    }

    fn handle(
        &mut self,
        state: &AppState,
        market: DemoMarket,
        key: &str,
        symbol: &str,
        cmd: Option<Command>,
        now: i64,
    ) -> Result<Value, &'static str> {
        let mut a = read(state, key)?;
        self.advance(state, market, key, &mut a, now)?;
        let s = symbol.to_owned();
        if !market.valid_symbol(&s)
            || (!market.is_baseline(&s)
                && !self.catalog.iter().any(|r| r.symbol == s)
                && !a.symbols().contains(&s))
        {
            return Err("symbol");
        }
        self.watched.insert(s.clone(), now);
        let spec = self.spec(market, &s).ok_or(if self.failures.contains(&s) {
            "contract"
        } else {
            "loading"
        })?;
        let mut book = self.book(market, &a);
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
        Ok(json!({
            "market": market.as_str(),
            "account": a,
            "marks": marks,
            "totals": a.portfolio(&book),
            "quote": q,
            "spec": spec,
            "specs": specs,
            "live": q.is_some_and(|q| q.live(now)),
            "now": now
        }))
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
    let market = DemoMarket::parse(req.market.as_deref());
    if !market.is_baseline(&req.symbol) && market.valid_symbol(&req.symbol) {
        match market {
            DemoMarket::Cfd => {
                catalog(state).await;
            }
            DemoMarket::Futures => {
                futures_catalog(state).await;
            }
        }
    }
    let key = format!("{}{}", ledger_prefix(market), id.to_ascii_lowercase());
    // Hydrate missing contract spec and initial quote inline on first GET so switching
    // symbols returns ready-to-trade data in one round-trip instead of 409 "loading" / null quote.
    if cmd.is_none() && market.valid_symbol(&req.symbol) {
        let (known_in_catalog, has_spec, has_quote) = {
            let rt = state.demo.lock();
            let ms = rt.market_state(market);
            let known = market.is_baseline(&req.symbol)
                || ms.catalog.iter().any(|r| r.symbol == req.symbol);
            (
                known,
                ms.spec(market, &req.symbol).is_some(),
                ms.quotes.contains_key(&req.symbol),
            )
        };
        if known_in_catalog && (!has_spec || !has_quote) {
            let sym_list = vec![req.symbol.clone()];
            let sym_ref = req.symbol.as_str();
            if !has_spec && !has_quote {
                tokio::join!(
                    update_specs(state, market, sym_list),
                    async {
                        if state.demo.lock().market_state(market).spec(market, sym_ref).is_some() {
                            tick(state, market, sym_ref).await;
                        }
                    }
                );
                if !state.demo.lock().market_state(market).quotes.contains_key(sym_ref)
                    && state.demo.lock().market_state(market).spec(market, sym_ref).is_some()
                {
                    tick(state, market, sym_ref).await;
                }
            } else if !has_spec {
                update_specs(state, market, sym_list).await;
            } else if !has_quote {
                tick(state, market, sym_ref).await;
            }
        }
    }
    let result = state.demo.lock().market_state_mut(market).handle(
        state,
        market,
        &key,
        &req.symbol,
        cmd,
        Utc::now().timestamp_millis(),
    );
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

async fn update_specs(state: &AppState, market: DemoMarket, symbols: Vec<String>) {
    let mut failed: HashSet<_> = symbols.iter().cloned().collect();
    match market {
        DemoMarket::Cfd => fetch_cfd_specs(state, &symbols, &mut failed).await,
        DemoMarket::Futures => fetch_futures_specs(state, &symbols, &mut failed).await,
    }
    let mut rt = state.demo.lock();
    let ms = rt.market_state_mut(market);
    for symbol in symbols {
        ms.failures.remove(&symbol);
    }
    ms.failures.extend(failed);
}

async fn fetch_cfd_specs(state: &AppState, symbols: &[String], failed: &mut HashSet<String>) {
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
                    &format!("{CFD_CONTRACT_PREFIX}{}", spec.symbol),
                    &raw,
                    &Utc::now().to_rfc3339(),
                );
            }
            state.demo.lock().cfd.specs.insert(spec.symbol.clone(), spec);
        }
    }
}

async fn fetch_futures_specs(state: &AppState, symbols: &[String], failed: &mut HashSet<String>) {
    let now = Utc::now().timestamp_millis();
    for symbol in symbols {
        let Ok(v) = state.gate_rest.fetch_futures_contract(symbol).await else {
            continue;
        };
        if let Some(spec) = Spec::parse_futures(&v, now) {
            if !failed.remove(&spec.symbol) {
                continue;
            }
            if let Ok(raw) = serde_json::to_string(&spec) {
                let _ = state.main_db.kv_set(
                    &format!("{FUTURES_CONTRACT_PREFIX}{}", spec.symbol),
                    &raw,
                    &Utc::now().to_rfc3339(),
                );
            }
            state
                .demo
                .lock()
                .futures
                .specs
                .insert(spec.symbol.clone(), spec);
        }
    }
}

async fn tick(state: &AppState, market: DemoMarket, s: &str) {
    let Some(spec) = state.demo.lock().market_state(market).spec(market, s) else {
        return;
    };
    let quote = match market {
        DemoMarket::Cfd => state
            .gate_rest
            .fetch_tradfi_ticker(s)
            .await
            .ok()
            .and_then(|v| Quote::parse(s, &v, spec.digits as usize)),
        DemoMarket::Futures => state
            .gate_rest
            .fetch_futures_ticker(s)
            .await
            .ok()
            .and_then(|v| Quote::parse_futures(s, &v, spec.digits as usize)),
    };
    let now = Utc::now().timestamp_millis();
    let mut rt = state.demo.lock();
    let ms = rt.market_state_mut(market);
    if let Some(q) = quote {
        if ms.quotes.get(s).is_none_or(|old| q.at >= old.at) {
            ms.quotes.insert(s.into(), q);
        }
    }
    let keys: Vec<_> = ms
        .active
        .iter()
        .filter(|(_, symbols)| symbols.contains(s))
        .map(|(k, _)| k.clone())
        .collect();
    for key in keys {
        if read(state, &key)
            .and_then(|mut a| ms.advance(state, market, &key, &mut a, now))
            .is_err()
        {
            eprintln!("Demo ledger unavailable");
        }
    }
}

fn load_market_from_db(state: &AppState, market: DemoMarket, catalog_key: &str) -> Result<(), String> {
    if let Some(raw) = state.main_db.kv_get(catalog_key)? {
        if let Ok(mut items) = serde_json::from_str::<Vec<SourceSymbolItem>>(&raw) {
            items.retain(|r| market.valid_symbol(&r.symbol));
            state.demo.lock().market_state_mut(market).catalog = Arc::new(items);
        }
    }
    for (_, raw) in state.main_db.kv_list(contract_prefix(market))? {
        if let Ok(spec) = serde_json::from_str::<Spec>(&raw) {
            state
                .demo
                .lock()
                .market_state_mut(market)
                .specs
                .insert(spec.symbol.clone(), spec);
        }
    }
    for (key, raw) in state.main_db.kv_list(ledger_prefix(market))? {
        let Ok(a) = serde_json::from_str::<Account>(&raw) else {
            eprintln!("Unreadable demo ledger, skipping automatic processing");
            continue;
        };
        let symbols: HashSet<_> = a
            .symbols()
            .into_iter()
            .filter(|s| market.valid_symbol(s))
            .collect();
        if !symbols.is_empty() {
            state
                .demo
                .lock()
                .market_state_mut(market)
                .active
                .insert(key, symbols);
        }
    }
    Ok(())
}

pub fn start(state: Arc<AppState>) -> Result<(), String> {
    // Restore subscriptions from SQLite before accepting requests. Network
    // operations are outside the lock shared by matching and HTTP mutations.
    load_market_from_db(&state, DemoMarket::Cfd, CFD_CATALOG_KEY)?;
    load_market_from_db(&state, DemoMarket::Futures, FUTURES_CATALOG_KEY)?;
    let mut shutdown = state.subscribe_shutdown();
    tokio::spawn(async move {
        let mut refresh: HashMap<(u8, String), i64> = HashMap::new();
        let mut next_batch = [0_i64; 2];
        let mut last: HashMap<(u8, String), i64> = HashMap::new();
        loop {
            tokio::select! {
                _=shutdown.changed()=>break,
                _=tokio::time::sleep(Duration::from_millis(250))=>{}
            }
            let now = Utc::now().timestamp_millis();
            let mut tasks = tokio::task::JoinSet::new();
            for (idx, market) in [(0usize, DemoMarket::Cfd), (1usize, DemoMarket::Futures)] {
                let symbols: HashSet<_> = {
                    let mut rt = state.demo.lock();
                    let ms = rt.market_state_mut(market);
                    ms.watched.retain(|_, at| now - *at < 10000);
                    ms.active
                        .values()
                        .flatten()
                        .chain(ms.watched.keys())
                        .cloned()
                        .collect()
                };
                if symbols.is_empty() {
                    continue;
                }
                if now >= next_batch[idx] {
                    // Gate CFD accepts up to ten contracts per signed request.
                    // Futures contracts are public and refreshed individually in batches.
                    let batch: Vec<_> = symbols
                        .iter()
                        .filter(|s| now >= *refresh.get(&(idx as u8, (*s).clone())).unwrap_or(&0))
                        .take(if market == DemoMarket::Cfd { 10 } else { 4 })
                        .cloned()
                        .collect();
                    if !batch.is_empty() {
                        next_batch[idx] = now + 600;
                        let rt = state.demo.lock();
                        let ms = rt.market_state(market);
                        for s in &batch {
                            let ttl = match ms.specs.get(s) {
                                Some(spec)
                                    if !ms.failures.contains(s)
                                        && (market == DemoMarket::Futures
                                            || spec.currency == "USD") =>
                                {
                                    900000
                                }
                                Some(_) => 30000,
                                None => 10000,
                            };
                            refresh.insert((idx as u8, s.clone()), now + ttl);
                        }
                        drop(rt);
                        let state = state.clone();
                        tokio::spawn(async move {
                            update_specs(&state, market, batch).await;
                        });
                    }
                }
                for s in symbols {
                    let delay = if market == DemoMarket::Cfd
                        && state
                            .demo
                            .lock()
                            .cfd
                            .quotes
                            .get(&s)
                            .is_some_and(|q| !q.open)
                    {
                        10000
                    } else {
                        1000
                    };
                    let key = (idx as u8, s.clone());
                    if now - last.get(&key).copied().unwrap_or(0) < delay {
                        continue;
                    }
                    last.insert(key, now);
                    let state = state.clone();
                    tasks.spawn(async move {
                        tick(&state, market, &s).await;
                    });
                }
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
