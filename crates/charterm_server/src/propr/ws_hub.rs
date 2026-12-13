use parking_lot::Mutex;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::broadcast;
use tokio::task::JoinHandle;

#[derive(Default)]
pub struct ProprWsHub {
    latest_marks: Mutex<HashMap<String, f64>>,
    connected: Mutex<bool>,
    last_connected_at: Mutex<Option<i64>>,
    tx: Mutex<Option<broadcast::Sender<Value>>>,
    worker: Mutex<Option<JoinHandle<()>>>,
}

impl ProprWsHub {
    pub fn new() -> Self {
        let (tx, _) = broadcast::channel(128);
        Self {
            latest_marks: Mutex::new(HashMap::new()),
            connected: Mutex::new(false),
            last_connected_at: Mutex::new(None),
            tx: Mutex::new(Some(tx)),
            worker: Mutex::new(None),
        }
    }

    pub fn get_latest_marks(&self) -> HashMap<String, f64> {
        self.latest_marks.lock().clone()
    }

    pub fn reset_connection(&self) {
        if let Some(handle) = self.worker.lock().take() {
            handle.abort();
        }
        *self.connected.lock() = false;
    }

    pub fn ingest_raw_message(&self, raw: &str) {
        let Ok(parsed) = serde_json::from_str::<Value>(raw) else {
            return;
        };
        if let Some(mids) = parsed
            .get("data")
            .and_then(|d| d.get("mids"))
            .or_else(|| parsed.get("mids"))
            .and_then(|v| v.as_object())
        {
            let mut lock = self.latest_marks.lock();
            for (k, v) in mids {
                if let Some(px) = v
                    .as_f64()
                    .or_else(|| v.as_str().and_then(|s| s.parse::<f64>().ok()))
                    .filter(|p| p.is_finite() && *p > 0.0)
                {
                    lock.insert(k.clone(), px);
                }
            }
        }
        if let Some(tx) = self.tx.lock().as_ref() {
            let _ = tx.send(json!({
                "type": "message",
                "data": parsed,
                "timestamp": chrono::Utc::now().timestamp_millis()
            }));
        }
    }

    pub fn subscribe(self: &Arc<Self>) -> (Value, broadcast::Receiver<Value>) {
        let marks_cnt = self.latest_marks.lock().len();
        let is_conn = *self.connected.lock();
        let last_conn = *self.last_connected_at.lock();
        let mut guard = self.tx.lock();
        let rx = match guard.as_ref() {
            Some(tx) => tx.subscribe(),
            None => {
                let (tx, rx) = broadcast::channel(128);
                *guard = Some(tx);
                rx
            }
        };
        let status_evt = json!({
            "type": "status",
            "data": {
                "connected": is_conn,
                "lastConnectedAt": last_conn,
                "marksCount": marks_cnt,
            },
            "timestamp": chrono::Utc::now().timestamp_millis()
        });
        (status_evt, rx)
    }
}
