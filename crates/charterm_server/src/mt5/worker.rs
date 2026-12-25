use crate::db::candle_db::CandleDb;
use crate::db::main_db::MainDb;
use crate::db::signal_repo::{
    evaluate_live_signal_in_db, list_tracked_signals, ListTrackedSignalsFilter,
};
use crate::market::instruments::resolve_symbol;
use crate::market::signal_lifecycle::LiveBarLike;
use crate::mt5::config::Mt5RuntimeConfigStore;
use crate::mt5::events::{detect_mt5_trade_events, Mt5TradeEventBus, TradeDiffState};
use crate::mt5::mcp::Mt5McpClient;
use crate::mt5::types::{McpEndpointStatus, Mt5AccountSummary, Mt5HistoryTrade, Mt5Position};
use parking_lot::{Mutex, RwLock};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::Mutex as AsyncMutex;

const OPEN_POLL_INTERVAL_MS: u64 = 1_500;
const BASE_OFFLINE_BACKOFF_MS: i64 = 10_000;
const MAX_OFFLINE_BACKOFF_MS: i64 = 60_000;

#[derive(Clone, Default)]
pub struct WorkerSnapshot {
    pub account: Option<Mt5AccountSummary>,
    pub positions: Vec<Mt5Position>,
    pub history: Vec<Mt5HistoryTrade>,
    pub connected: bool,
    pub endpoint: String,
    pub last_checked: String,
    pub endpoint_statuses: Vec<McpEndpointStatus>,
    pub last_error: Option<String>,
    pub server_offset_hours: Option<f64>,
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WebhookApplyStats {
    pub success: bool,
    pub opened_trades_notified: usize,
    pub closed_trades_notified: usize,
    pub sl_tp_modified_notified: usize,
    pub margin_call_notified: bool,
}

#[derive(Default)]
struct WorkerLoopState {
    active_endpoint: Option<String>,
    active_api_key: String,
    last_login: Option<i64>,
    consecutive_failures: u32,
    next_detect_at_ms: i64,
    prev_positions: Option<Vec<Mt5Position>>,
    diff_state: TradeDiffState,
}

fn offline_backoff_ms(consecutive_failures: u32) -> i64 {
    let shift = (consecutive_failures / 3).min(3);
    let backoff = BASE_OFFLINE_BACKOFF_MS * (1_i64 << shift);
    backoff.min(MAX_OFFLINE_BACKOFF_MS)
}

pub struct Mt5BackgroundWorker {
    config_store: Arc<Mt5RuntimeConfigStore>,
    mcp_client: Arc<Mt5McpClient>,
    event_bus: Arc<Mt5TradeEventBus>,
    snapshot: RwLock<WorkerSnapshot>,
    loop_state: AsyncMutex<WorkerLoopState>,
    config_changed: tokio::sync::Notify,
    started: AtomicBool,
    startup_resolved: AtomicBool,
    signal_db_hook: Mutex<Option<(Arc<MainDb>, Arc<CandleDb>)>>,
}

impl Mt5BackgroundWorker {
    pub fn new(root_dir: PathBuf, http: reqwest::Client) -> Self {
        Self {
            config_store: Arc::new(Mt5RuntimeConfigStore::new(root_dir)),
            mcp_client: Arc::new(Mt5McpClient::new(http)),
            event_bus: Arc::new(Mt5TradeEventBus::new()),
            snapshot: RwLock::new(WorkerSnapshot::default()),
            loop_state: AsyncMutex::new(WorkerLoopState::default()),
            config_changed: tokio::sync::Notify::new(),
            started: AtomicBool::new(false),
            startup_resolved: AtomicBool::new(false),
            signal_db_hook: Mutex::new(None),
        }
    }

    pub fn set_signal_db_hook(&self, main_db: Arc<MainDb>, candle_db: Arc<CandleDb>) {
        *self.signal_db_hook.lock() = Some((main_db, candle_db));
    }

    async fn evaluate_open_signals_from_mt5(&self, positions: &[Mt5Position], now_ms: i64) {
        let Some((main_db, candle_db)) = self.signal_db_hook.lock().clone() else {
            return;
        };
        let mut price_map: HashMap<String, f64> = HashMap::new();
        for pos in positions {
            if !pos.current_price.is_finite() || pos.current_price <= 0.0 {
                continue;
            }
            let up = pos.symbol.trim().to_uppercase();
            if !up.is_empty() {
                price_map.insert(up, pos.current_price);
            }
            if let Some(canon) = resolve_symbol(&pos.symbol) {
                price_map.insert(canon, pos.current_price);
            }
        }
        if price_map.is_empty() {
            return;
        }
        let eval_res = tokio::task::spawn_blocking(move || {
            let symbols: Vec<String> = price_map.keys().cloned().collect();
            let listed = list_tracked_signals(
                &main_db,
                &ListTrackedSignalsFilter {
                    symbols,
                    source: Some("live".to_string()),
                    status_group: Some("open".to_string()),
                    limit: Some(500),
                    ..Default::default()
                },
            )?;
            for view in listed.signals {
                let rec = view.record;
                if rec.signal_source.as_deref() != Some("mt5") {
                    continue;
                }
                let Some(&price) = price_map.get(&rec.symbol.to_uppercase()) else {
                    continue;
                };
                let live_bar = LiveBarLike {
                    timestamp: Some(now_ms),
                    time: Some(now_ms),
                    open: price,
                    high: price,
                    low: price,
                    close: price,
                };
                if let Err(err) = evaluate_live_signal_in_db(
                    &main_db,
                    Some(&candle_db),
                    Some(&rec.id),
                    Some(&rec.symbol),
                    Some(&rec.timeframe),
                    &live_bar,
                    now_ms,
                ) {
                    eprintln!(
                        "[mt5_worker] signal evaluation skipped for {}: {err}",
                        rec.id
                    );
                }
            }
            Ok::<_, String>(())
        })
        .await;
        if let Ok(Err(err)) = eval_res {
            eprintln!("[mt5_worker] open signal query failed: {err}");
        } else if let Err(err) = eval_res {
            eprintln!("[mt5_worker] signal evaluation task failed: {err}");
        }
    }

    pub fn config_store(&self) -> &Mt5RuntimeConfigStore {
        &self.config_store
    }

    pub fn mcp_client(&self) -> &Arc<Mt5McpClient> {
        &self.mcp_client
    }

    pub fn event_bus(&self) -> &Arc<Mt5TradeEventBus> {
        &self.event_bus
    }

    pub fn latest_snapshot(&self) -> WorkerSnapshot {
        self.snapshot.read().clone()
    }

    pub fn is_connected(&self) -> bool {
        self.snapshot.read().connected
    }

    pub fn has_resolved_startup(&self) -> bool {
        self.startup_resolved.load(Ordering::SeqCst)
    }

    pub fn active_endpoint(&self) -> Option<(String, String)> {
        if !self.config_store.load().enabled {
            return None;
        }
        let snap = self.snapshot.read();
        if snap.connected && !snap.endpoint.is_empty() && snap.endpoint != "webhook" {
            Some((snap.endpoint.clone(), self.config_store.resolve_key_for_endpoint(&snap.endpoint)))
        } else {
            None
        }
    }

    pub async fn invalidate_endpoint(&self) {
        let mut inner = self.loop_state.lock().await;
        inner.active_endpoint = None;
        inner.active_api_key.clear();
        inner.consecutive_failures = 0;
        inner.next_detect_at_ms = 0;
        inner.prev_positions = None;
        inner.diff_state = TradeDiffState::default();
        *self.snapshot.write() = WorkerSnapshot::default();
        self.config_changed.notify_one();
    }

    pub fn ensure_started(self: &Arc<Self>) {
        let (tx, rx) = tokio::sync::watch::channel(false);
        if let Some(handle) = self.ensure_started_with_shutdown(rx) {
            tokio::spawn(async move {
                let _ = handle.await;
                drop(tx);
            });
        }
    }

    pub fn ensure_started_with_shutdown(
        self: &Arc<Self>,
        mut shutdown_rx: tokio::sync::watch::Receiver<bool>,
    ) -> Option<tokio::task::JoinHandle<()>> {
        if self.started.swap(true, Ordering::SeqCst) {
            return None;
        }
        let worker = Arc::clone(self);
        Some(tokio::spawn(async move {
            loop {
                if *shutdown_rx.borrow() {
                    break;
                }
                if !worker.config_store.load().enabled {
                    worker.startup_resolved.store(true, Ordering::SeqCst);
                    tokio::select! {
                        _ = worker.config_changed.notified() => continue,
                        _ = shutdown_rx.changed() => break,
                    }
                }
                tokio::select! {
                    _ = shutdown_rx.changed() => {
                        if *shutdown_rx.borrow() {
                            break;
                        }
                    }
                    _ = worker.poll_once() => {}
                }
                tokio::select! {
                    _ = shutdown_rx.changed() => {
                        if *shutdown_rx.borrow() {
                            break;
                        }
                    }
                    _ = tokio::time::sleep(Duration::from_millis(OPEN_POLL_INTERVAL_MS)) => {}
                }
            }
        }))
    }

    pub async fn poll_once(&self) -> bool {
        let cfg = self.config_store.load();
        if !cfg.enabled {
            self.startup_resolved.store(true, Ordering::SeqCst);
            return false;
        }
        let now_ms = chrono::Utc::now().timestamp_millis();
        let now_iso = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let mut inner = self.loop_state.lock().await;
        if !self.config_store.load().enabled {
            return false;
        }

        if inner.active_endpoint.is_none() {
            if now_ms < inner.next_detect_at_ms {
                return false;
            }
            let (detected, statuses) = self
                .mcp_client
                .detect_active_endpoint(&cfg.endpoint, &cfg.api_key, &cfg.port_keys)
                .await;
            self.startup_resolved.store(true, Ordering::SeqCst);
            if let Some(ep) = detected {
                let key = self.config_store.resolve_key_for_endpoint(&ep);
                if inner.active_endpoint.as_deref() != Some(&ep) {
                    inner.prev_positions = None;
                    inner.diff_state = TradeDiffState::default();
                }
                inner.active_endpoint = Some(ep);
                inner.active_api_key = key;
                inner.consecutive_failures = 0;
                inner.next_detect_at_ms = 0;
                self.snapshot.write().endpoint_statuses = statuses;
            } else {
                inner.consecutive_failures = inner.consecutive_failures.saturating_add(1);
                inner.next_detect_at_ms = now_ms + offline_backoff_ms(inner.consecutive_failures);
                let mut snap = self.snapshot.write();
                snap.connected = false;
                snap.last_checked = now_iso;
                snap.endpoint_statuses = statuses;
                snap.last_error = Some("No reachable MT5 MCP endpoint".into());
                return false;
            }
        }

        let ep = inner.active_endpoint.clone().unwrap_or_default();
        let key = inner.active_api_key.clone();
        let fetch = self.mcp_client.fetch_mt5_snapshot(&ep, &key, true, 4000).await;

        if !fetch.success {
            inner.consecutive_failures = inner.consecutive_failures.saturating_add(1);
            let mut snap = self.snapshot.write();
            snap.last_checked = now_iso;
            snap.last_error = fetch.error;
            if inner.consecutive_failures >= 3 {
                inner.active_endpoint = None;
                inner.next_detect_at_ms = now_ms + offline_backoff_ms(inner.consecutive_failures);
                snap.connected = false;
            }
            return false;
        }

        inner.consecutive_failures = 0;
        let next_login = fetch.account.as_ref().map(|a| a.login);
        if inner.last_login.is_some() && next_login.is_some() && inner.last_login != next_login {
            inner.prev_positions = None;
            inner.diff_state = TradeDiffState::default();
        }
        inner.last_login = next_login;

        let prev_positions = inner.prev_positions.take();
        let events = detect_mt5_trade_events(
            prev_positions.as_deref(),
            &fetch.positions,
            &fetch.history,
            &mut inner.diff_state,
            now_ms,
        );
        inner.prev_positions = Some(fetch.positions.clone());

        if !events.is_empty() {
            self.event_bus.publish(events);
        }

        let eval_positions = fetch.positions.clone();
        {
            let mut snap = self.snapshot.write();
            snap.connected = true;
            snap.endpoint = ep;
            snap.account = fetch.account;
            snap.positions = fetch.positions;
            snap.history = fetch.history;
            snap.last_checked = now_iso;
            snap.last_error = None;
        }
        drop(inner);
        self.evaluate_open_signals_from_mt5(&eval_positions, now_ms)
            .await;
        true
    }

    pub async fn apply_webhook_payload(
        &self,
        mut account: Mt5AccountSummary,
        positions: Vec<Mt5Position>,
        history: Vec<Mt5HistoryTrade>,
        server_offset_hours: Option<f64>,
    ) -> WebhookApplyStats {
        let now_ms = chrono::Utc::now().timestamp_millis();
        let now_iso = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let mut inner = self.loop_state.lock().await;

        let (same_login, prev_account, prev_history) = {
            let prev_snap = self.snapshot.read();
            let same = prev_snap
                .account
                .as_ref()
                .is_some_and(|a| a.login == account.login);
            (same, prev_snap.account.clone(), prev_snap.history.clone())
        };

        if same_login {
            if let Some(prev) = prev_account {
                if account.name.is_none() {
                    account.name = prev.name;
                }
                if account.broker == "MetaTrader 5" && prev.broker != "MetaTrader 5" && !prev.broker.is_empty() {
                    account.broker = prev.broker;
                }
                if account.server.is_empty() && !prev.server.is_empty() {
                    account.server = prev.server;
                }
                if account.leverage == 400 && prev.leverage != 400 && prev.leverage > 0 {
                    account.leverage = prev.leverage;
                }
                if account.currency == "USD" && !prev.currency.is_empty() && prev.currency != "USD" {
                    account.currency = prev.currency;
                }
            }
        }

        let effective_history = if !history.is_empty() {
            history
        } else if same_login {
            prev_history
        } else {
            Vec::new()
        };

        if !effective_history.is_empty() {
            let total_realized: f64 = effective_history
                .iter()
                .map(|h| h.profit + h.swap + h.commission)
                .sum();
            let realized_round = (total_realized * 100.0).round() / 100.0;
            account.total_realized_profit = Some(realized_round);
            account.initial_balance =
                Some(((account.balance - total_realized) * 100.0).round() / 100.0);
        }
        account.last_updated = now_iso.clone();

        let next_login = Some(account.login);
        if inner.last_login.is_some() && inner.last_login != next_login {
            inner.prev_positions = None;
            inner.diff_state = TradeDiffState::default();
        }
        inner.last_login = next_login;

        let prev_positions = inner.prev_positions.take();
        let events = detect_mt5_trade_events(
            prev_positions.as_deref(),
            &positions,
            &effective_history,
            &mut inner.diff_state,
            now_ms,
        );
        inner.prev_positions = Some(positions.clone());

        if !events.is_empty() {
            self.event_bus.publish(events);
        }

        let mut snap = self.snapshot.write();
        snap.connected = true;
        snap.endpoint = "webhook".to_string();
        snap.account = Some(account);
        snap.positions = positions;
        snap.history = effective_history;
        snap.last_checked = now_iso;
        snap.last_error = None;
        if let Some(off) = server_offset_hours {
            snap.server_offset_hours = Some(off);
        } else if !same_login {
            snap.server_offset_hours = None;
        }

        WebhookApplyStats {
            success: true,
            opened_trades_notified: 0,
            closed_trades_notified: 0,
            sl_tp_modified_notified: 0,
            margin_call_notified: false,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn worker_exits_promptly_when_shutdown_signaled() {
        let root = std::env::temp_dir().join(format!("charterm_mt5_sd_{}", std::process::id()));
        let worker = Arc::new(Mt5BackgroundWorker::new(root, reqwest::Client::new()));
        let (tx, rx) = tokio::sync::watch::channel(false);
        let handle = worker
            .ensure_started_with_shutdown(rx)
            .expect("handle spawned");
        tx.send(true).unwrap();
        tokio::time::timeout(Duration::from_secs(2), handle)
            .await
            .expect("worker stopped within 2s")
            .expect("worker joined cleanly");
    }

    #[tokio::test]
    async fn signal_db_hook_advances_matching_mt5_open_signal() {
        use crate::db::signal_repo::{
            get_tracked_signal_by_id, sync_playbook_signal_lifecycle, SyncPlaybookSignalInput,
        };
        use crate::db::candle_db::HistoricalCandleSource;
        use crate::routes::desk_price_action::{
            PriceActionScorecard, PriceActionSignalOut, ScorecardItem,
        };

        let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let main_db = Arc::new(MainDb::open_in_memory(&drizzle).unwrap());
        let candle_db = Arc::new(CandleDb::open_in_memory().unwrap());
        let now_ms = 1_735_689_900_000_i64;
        let sig = PriceActionSignalOut {
            symbol: "XAUUSD".to_string(),
            timeframe: "m5".to_string(),
            htf_timeframe: "h1".to_string(),
            stance: "buy".to_string(),
            setup: "trend_pullback".to_string(),
            setup_name_vi: "Hồi quy",
            setup_name_en: "Trend Pullback",
            execution_model: "confirmation",
            execution_status: "in_zone",
            confirmed_bar_time: now_ms - 300_000,
            entry_price: 2650.0,
            entry_min: 2649.0,
            entry_max: 2651.0,
            stop_loss: 2640.0,
            take_profit1: 2670.0,
            take_profit2: 2680.0,
            rr_ratio: 2.0,
            invalidation: "SL".to_string(),
            invalidation_vi: "SL".to_string(),
            lot_size: 0.1,
            risk_usd: 100.0,
            risk_percent: 1.0,
            account_balance: 10_000.0,
            scorecard: PriceActionScorecard {
                total_score: 8,
                max_possible_score: 9,
                grade: "A",
                direction: "buy".to_string(),
                htf_bias: "bullish".to_string(),
                executable: true,
                suggested_risk_pct: 1.0,
                action_vi: "Vào lệnh",
                action_en: "Execute",
                items: vec![ScorecardItem {
                    id: "htf",
                    name: "HTF",
                    name_vi: "HTF",
                    max_score: 2,
                    score: 2,
                    reason: "ok".to_string(),
                    reason_vi: "ok".to_string(),
                }],
            },
            executable: true,
            notes_vi: vec![],
            notes_en: vec![],
            timestamp: now_ms - 300_000,
            outcome: None,
            alternatives: None,
        };
        let sync = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: "XAUUSD",
            timeframe: "m5",
            signal: &sig,
            ltf_bars: &[],
            live_bar: None,
            now_ms: now_ms - 300_000,
            main_db: &main_db,
            candle_db: Some(&candle_db),
            candle_source: Some(HistoricalCandleSource::Mt5),
        })
        .unwrap();
        let sig_id = sync.open_signal.unwrap().id;

        let root = std::env::temp_dir().join(format!("charterm_mt5_sig_{}", std::process::id()));
        let worker = Mt5BackgroundWorker::new(root, reqwest::Client::new());
        worker.set_signal_db_hook(Arc::clone(&main_db), Arc::clone(&candle_db));

        let pos = Mt5Position {
            ticket: 42,
            symbol: "XAUUSD".to_string(),
            side: "buy".to_string(),
            volume: 0.1,
            open_price: 2650.0,
            current_price: 2681.0,
            sl: 2640.0,
            tp: 2680.0,
            profit: 310.0,
            swap: 0.0,
            commission: 0.0,
            open_time: "2025-01-01T00:00:00Z".to_string(),
            comment: None,
        };
        worker.evaluate_open_signals_from_mt5(&[pos], now_ms).await;

        let updated = get_tracked_signal_by_id(&main_db, &sig_id).unwrap().unwrap();
        assert_eq!(updated.status, "TP2_HIT");
    }
}
