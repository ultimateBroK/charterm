use crate::ai::decision::DecisionManager;
use crate::db::candle_db::CandleDb;
use crate::db::main_db::MainDb;
use crate::market::cache::ForexCache;
use crate::market::calendar::{CalendarEndpoints, CalendarUpstreamResult};
use crate::market::feed_hub::MarketFeedHub;
use crate::market::gate_client::GateRestClient;
use crate::mt5::worker::Mt5BackgroundWorker;
use crate::tts::TtsManager;
use flate2::write::GzEncoder;
use flate2::Compression;
use parking_lot::Mutex;
use std::collections::{HashMap, VecDeque};
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;
use std::time::Instant;

const MAX_GZIP_CACHE_ITEMS: usize = 64;

pub struct GzipCacheEntry {
    pub body: axum::body::Bytes,
    pub content_type: &'static str,
}

pub struct ShellCacheEntry {
    pub path: PathBuf,
    pub len: u64,
    pub modified: Option<std::time::SystemTime>,
    pub raw: axum::body::Bytes,
    pub gzip: Option<axum::body::Bytes>,
}

pub struct GzipLruCache {
    order: VecDeque<String>,
    map: HashMap<String, Arc<GzipCacheEntry>>,
}

impl Default for GzipLruCache {
    fn default() -> Self {
        Self::new()
    }
}

impl GzipLruCache {
    pub fn new() -> Self {
        Self {
            order: VecDeque::new(),
            map: HashMap::new(),
        }
    }

    pub fn get(&mut self, key: &str) -> Option<Arc<GzipCacheEntry>> {
        let hit = self.map.get(key)?.clone();
        self.order.retain(|k| k != key);
        self.order.push_back(key.to_string());
        Some(hit)
    }

    pub fn put(&mut self, key: String, entry: GzipCacheEntry) -> Arc<GzipCacheEntry> {
        if self.map.contains_key(&key) {
            self.order.retain(|k| k != &key);
        } else if self.map.len() >= MAX_GZIP_CACHE_ITEMS {
            if let Some(oldest) = self.order.pop_front() {
                self.map.remove(&oldest);
            }
        }
        let arc = Arc::new(entry);
        self.order.push_back(key.clone());
        self.map.insert(key, arc.clone());
        arc
    }
}

pub fn gzip_bytes(raw: &[u8]) -> Result<Vec<u8>, String> {
    let mut enc = GzEncoder::new(Vec::new(), Compression::new(6));
    enc.write_all(raw).map_err(|e| e.to_string())?;
    enc.finish().map_err(|e| e.to_string())
}

pub struct AppState {
    pub main_db: Arc<MainDb>,
    pub candle_db: Arc<CandleDb>,
    pub client_dir: PathBuf,
    pub public_dir: PathBuf,
    pub gzip_cache: Mutex<GzipLruCache>,
    pub shell_cache: Mutex<Option<ShellCacheEntry>>,
    pub http: reqwest::Client,
    pub mt5_worker: Arc<Mt5BackgroundWorker>,
    pub feed_hub: Arc<MarketFeedHub>,
    pub forex_cache: Arc<ForexCache>,
    pub demo: Mutex<crate::demo::Runtime>,
    pub gate_rest: GateRestClient,
    pub calendar_stale: Mutex<HashMap<String, CalendarUpstreamResult>>,
    pub calendar_endpoints: CalendarEndpoints,
    pub tts: Arc<TtsManager>,
    pub decision: Arc<DecisionManager>,
    pub interpret_llm_base: Option<String>,
    pub interpret_llm_key: Option<String>,
    pub gate_api_base: String,
    pub gate_fx_url: String,
    pub gate_config_path: PathBuf,
    pub gate_cache: Mutex<Option<serde_json::Value>>,
    pub gate_fx_cache: Mutex<Option<serde_json::Value>>,
    pub propr_config_path: PathBuf,
    pub propr_api_base_override: Option<String>,
    pub propr_ws_url_override: Option<String>,
    pub propr_cache: Mutex<Option<serde_json::Value>>,
    pub propr_stop_lock: tokio::sync::Mutex<()>,
    pub propr_risk_cache: Mutex<HashMap<String, crate::propr::safety::AccountRiskSnapshot>>,
    pub propr_prefer_curl_hosts: Mutex<HashMap<String, i64>>,
    pub propr_universe_cache: Mutex<Option<(i64, serde_json::Value)>>,
    pub propr_ws: Arc<crate::propr::ws_hub::ProprWsHub>,
    pub exness_config_path: PathBuf,
    pub exness_ws: Arc<crate::exness::ws_hub::ExnessWsHub>,
    pub telegram_api_base: String,
    pub telegram_recent_dispatches: Mutex<HashMap<String, (i64, i64)>>,
    pub ai_key_auth_cache: Mutex<HashMap<String, (bool, i64)>>,
    pub ai_base_url_override: Option<String>,
    pub ai_server_key_override: Option<String>,
    pub policy: Arc<crate::http::policy::RoutePolicy>,
    pub started_at: Instant,
    pub shutting_down: Arc<AtomicBool>,
    shutdown_tx: tokio::sync::watch::Sender<bool>,
    pub shutdown_rx: tokio::sync::watch::Receiver<bool>,
    pub metrics: Arc<crate::http::metrics::ServerMetrics>,
    pub root_dir: PathBuf,
}

impl AppState {
    pub fn new(
        main_db: MainDb,
        candle_db: CandleDb,
        client_dir: PathBuf,
        public_dir: PathBuf,
        root_dir: PathBuf,
        http: reqwest::Client,
    ) -> Self {
        let gate_config_path = std::env::var("GATE_CONFIG_PATH")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .map(PathBuf::from)
            .unwrap_or_else(|| root_dir.join("data").join("gate").join("gate-server-config.json"));
        let propr_config_path = std::env::var("PROPR_CONFIG_PATH")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .map(PathBuf::from)
            .unwrap_or_else(|| root_dir.join("data").join("propr").join("propr-server-config.json"));
        let exness_config_path = crate::exness::config::resolve_exness_config_path(&root_dir);
        let tts = Arc::new(TtsManager::discover(&root_dir));
        let decision = Arc::new(DecisionManager::discover(&root_dir, http.clone()));
        let mt5_worker = Arc::new(Mt5BackgroundWorker::new(root_dir.clone(), http.clone()));
        let metrics = Arc::new(crate::http::metrics::ServerMetrics::new());
        let propr_ws = Arc::new(crate::propr::ws_hub::ProprWsHub::new());
        propr_ws.set_defaults(propr_config_path.clone(), None);
        propr_ws.set_metrics(metrics.clone());
        let exness_ws = Arc::new(crate::exness::ws_hub::ExnessWsHub::new());
        exness_ws.set_defaults(exness_config_path.clone(), http.clone());
        let feed_hub = MarketFeedHub::with_propr_and_exness(
            mt5_worker.clone(),
            http.clone(),
            propr_ws.clone(),
            exness_ws.clone(),
        );
        feed_hub.set_metrics(metrics.clone());
        let forex_cache = Arc::new(ForexCache::new());
        let gate_rest = GateRestClient::new(http.clone());
        let main_db = Arc::new(main_db);
        let candle_db = Arc::new(candle_db);
        let policy = Arc::new(crate::http::policy::RoutePolicy::from_env());
        let (shutdown_tx, shutdown_rx) = tokio::sync::watch::channel(false);
        Self {
            main_db,
            candle_db,
            client_dir,
            public_dir,
            gzip_cache: Mutex::new(GzipLruCache::new()),
            shell_cache: Mutex::new(None),
            http,
            mt5_worker,
            feed_hub,
            forex_cache,
            demo: Mutex::default(),
            gate_rest,
            calendar_stale: Mutex::new(HashMap::new()),
            calendar_endpoints: CalendarEndpoints::default(),
            tts,
            decision,
            interpret_llm_base: None,
            interpret_llm_key: None,
            gate_api_base: "https://api.gateio.ws/api/v4".to_string(),
            gate_fx_url: "https://open.er-api.com/v6/latest/USD".to_string(),
            gate_config_path,
            gate_cache: Mutex::new(None),
            gate_fx_cache: Mutex::new(None),
            propr_config_path,
            propr_api_base_override: None,
            propr_ws_url_override: None,
            propr_cache: Mutex::new(None),
            propr_stop_lock: tokio::sync::Mutex::new(()),
            propr_risk_cache: Mutex::new(HashMap::new()),
            propr_prefer_curl_hosts: Mutex::new(HashMap::new()),
            propr_universe_cache: Mutex::new(None),
            propr_ws,
            exness_config_path,
            exness_ws,
            telegram_api_base: "https://api.telegram.org".to_string(),
            telegram_recent_dispatches: Mutex::new(HashMap::new()),
            ai_key_auth_cache: Mutex::new(HashMap::new()),
            ai_base_url_override: None,
            ai_server_key_override: None,
            policy,
            started_at: Instant::now(),
            shutting_down: Arc::new(AtomicBool::new(false)),
            shutdown_tx,
            shutdown_rx,
            metrics,
            root_dir,
        }
    }

    pub fn data_dir(&self) -> PathBuf {
        self.root_dir.join("data")
    }

    pub fn subscribe_shutdown(&self) -> tokio::sync::watch::Receiver<bool> {
        self.shutdown_rx.clone()
    }

    pub fn trigger_shutdown(&self) {
        self.shutting_down
            .store(true, std::sync::atomic::Ordering::SeqCst);
        let _ = self.shutdown_tx.send(true);
    }

    pub fn for_test(
        main_db: MainDb,
        candle_db: CandleDb,
        client_dir: PathBuf,
        public_dir: PathBuf,
        root_dir: PathBuf,
    ) -> Self {
        let http = reqwest::Client::builder()
            .no_proxy()
            .timeout(std::time::Duration::from_secs(5))
            .build()
            .expect("test reqwest client");
        Self::new(main_db, candle_db, client_dir, public_dir, root_dir, http)
    }
}
