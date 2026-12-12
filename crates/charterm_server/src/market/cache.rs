use parking_lot::Mutex;
use serde::Serialize;
use serde_json::Value;
use std::collections::{HashMap, VecDeque};
use std::time::{SystemTime, UNIX_EPOCH};

const MAX_CACHE_ENTRIES: usize = 512;

#[derive(Clone)]
struct CacheEntry {
    value: Value,
    expires_at_ms: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CacheStats {
    pub size: usize,
    pub keys: Vec<String>,
}

pub struct ForexCache {
    inner: Mutex<CacheInner>,
}

struct CacheInner {
    map: HashMap<String, CacheEntry>,
    order: VecDeque<String>,
}

impl Default for ForexCache {
    fn default() -> Self {
        Self::new()
    }
}

pub fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

pub fn ttl_for_timeframe_ms(tf: &str) -> i64 {
    match tf {
        "m1" | "m2" | "m3" => 15_000,
        "m5" | "m10" => 30_000,
        "m15" | "m30" | "m45" => 60_000,
        "h1" | "h2" | "h3" => 180_000,
        "h4" | "h8" | "h12" => 300_000,
        _ => 900_000,
    }
}

impl ForexCache {
    pub fn new() -> Self {
        Self {
            inner: Mutex::new(CacheInner {
                map: HashMap::new(),
                order: VecDeque::new(),
            }),
        }
    }

    pub fn get(&self, key: &str) -> Option<Value> {
        let mut inner = self.inner.lock();
        let ts = now_ms();
        let entry = inner.map.get(key)?.clone();
        if entry.expires_at_ms <= ts {
            inner.map.remove(key);
            inner.order.retain(|k| k != key);
            return None;
        }
        inner.order.retain(|k| k != key);
        inner.order.push_back(key.to_string());
        Some(entry.value)
    }

    pub fn set(&self, key: String, value: Value, ttl_ms: i64) {
        let mut inner = self.inner.lock();
        let ts = now_ms();
        if inner.map.contains_key(&key) {
            inner.order.retain(|k| k != &key);
        } else if inner.map.len() >= MAX_CACHE_ENTRIES {
            if let Some(oldest) = inner.order.pop_front() {
                inner.map.remove(&oldest);
            }
        }
        inner.order.push_back(key.clone());
        inner.map.insert(
            key,
            CacheEntry {
                value,
                expires_at_ms: ts + ttl_ms.max(1_000),
            },
        );
    }

    pub fn delete(&self, key: &str) -> bool {
        let mut inner = self.inner.lock();
        let removed = inner.map.remove(key).is_some();
        if removed {
            inner.order.retain(|k| k != key);
        }
        removed
    }

    pub fn purge(&self, prefix: Option<&str>) -> usize {
        let mut inner = self.inner.lock();
        match prefix {
            Some(p) if !p.is_empty() => {
                let to_remove: Vec<String> = inner
                    .map
                    .keys()
                    .filter(|k| k.starts_with(p))
                    .cloned()
                    .collect();
                let count = to_remove.len();
                for k in &to_remove {
                    inner.map.remove(k);
                }
                inner.order.retain(|k| !k.starts_with(p));
                count
            }
            _ => {
                let count = inner.map.len();
                inner.map.clear();
                inner.order.clear();
                count
            }
        }
    }

    pub fn stats(&self) -> CacheStats {
        let mut inner = self.inner.lock();
        let ts = now_ms();
        let expired: Vec<String> = inner
            .map
            .iter()
            .filter(|(_, v)| v.expires_at_ms <= ts)
            .map(|(k, _)| k.clone())
            .collect();
        for k in &expired {
            inner.map.remove(k);
            inner.order.retain(|ok| ok != k);
        }
        let mut keys: Vec<String> = inner.map.keys().cloned().collect();
        keys.sort();
        CacheStats {
            size: keys.len(),
            keys,
        }
    }
}
