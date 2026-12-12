use crate::db::candle_db::CandleDb;
use crate::db::main_db::MainDb;
use flate2::write::GzEncoder;
use flate2::Compression;
use parking_lot::Mutex;
use std::collections::{HashMap, VecDeque};
use std::io::Write;
use std::path::PathBuf;
use std::sync::Arc;

const MAX_GZIP_CACHE_ITEMS: usize = 64;

pub struct GzipCacheEntry {
    pub body: Vec<u8>,
    pub content_type: &'static str,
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
    pub main_db: MainDb,
    pub candle_db: CandleDb,
    pub client_dir: PathBuf,
    pub public_dir: PathBuf,
    pub gzip_cache: Mutex<GzipLruCache>,
    pub http: reqwest::Client,
}
