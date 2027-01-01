use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{HashMap, VecDeque};
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExnessRateLimit {
    pub limit: usize,
    pub window_seconds: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ExnessLimits {
    pub global_account_rate: Option<ExnessRateLimit>,
    pub max_candles_per_request: Option<usize>,
    pub history_range_days: Option<u64>,
    pub history_age_days: Option<u64>,
    pub methods: HashMap<String, ExnessRateLimit>,
    pub ws_max_active_connections: Option<usize>,
    pub ws_max_inbound_bytes: Option<usize>,
    pub fetched_at_ms: i64,
}

impl ExnessLimits {
    pub fn from_api_json(v: &Value, now_ms: i64) -> Self {
        let rest = &v["limits"]["rest"];
        let global_account_rate = parse_rate(&rest["global_account_rate"]);
        let mut methods = HashMap::new();
        let mut max_candles_per_request = None;
        let mut history_range_days = None;
        let mut history_age_days = None;

        if let Some(arr) = rest["methods"].as_array() {
            for item in arr {
                let op = item["api_operation_id"].as_str().unwrap_or("");
                if !op.is_empty() {
                    if let Some(rl) = parse_rate(&item["rate_limit"]) {
                        methods.insert(op.to_string(), rl);
                    }
                }
                if op == "getCandleHistory" {
                    max_candles_per_request = item["limits"]["max_candles_per_request"]
                        .as_u64()
                        .map(|n| n as usize);
                } else if op == "getDealsHistory" {
                    history_range_days = item["limits"]["history_range_days"].as_u64();
                    history_age_days = item["limits"]["history_age_days"].as_u64();
                }
            }
        }

        let ws_global = &v["limits"]["websocket"]["global_account_limits"];
        Self {
            global_account_rate,
            max_candles_per_request,
            history_range_days,
            history_age_days,
            methods,
            ws_max_active_connections: ws_global["max_active_connections"].as_u64().map(|n| n as usize),
            ws_max_inbound_bytes: ws_global["max_inbound_message_bytes"].as_u64().map(|n| n as usize),
            fetched_at_ms: now_ms,
        }
    }

    pub fn effective_rate(&self, operation_id: &str) -> ExnessRateLimit {
        self.methods
            .get(operation_id)
            .cloned()
            .unwrap_or_else(|| match operation_id {
                "getCandleHistory" => ExnessRateLimit { limit: 2, window_seconds: 1 },
                "openPosition" | "closePosition" | "placePendingOrder" | "modifyOrder"
                | "cancelPendingOrder" => ExnessRateLimit { limit: 4, window_seconds: 1 },
                _ => self.global_account_rate.clone().unwrap_or(ExnessRateLimit {
                    limit: 10,
                    window_seconds: 1,
                }),
            })
    }
}

fn parse_rate(v: &Value) -> Option<ExnessRateLimit> {
    let limit = v["limit"].as_u64()? as usize;
    let window_seconds = v["window_seconds"].as_u64()?;
    if limit == 0 || window_seconds == 0 {
        return None;
    }
    Some(ExnessRateLimit { limit, window_seconds })
}

#[derive(Default)]
struct LimiterState {
    global: VecDeque<Instant>,
    per_op: HashMap<String, VecDeque<Instant>>,
}

#[derive(Default)]
pub struct ExnessRateLimiter {
    state: Mutex<LimiterState>,
}

impl ExnessRateLimiter {
    pub async fn acquire(&self, operation_id: &str, limits: &ExnessLimits) {
        let op_rate = limits.effective_rate(operation_id);
        let global_rate = limits
            .global_account_rate
            .clone()
            .unwrap_or(ExnessRateLimit { limit: 15, window_seconds: 1 });

        loop {
            let sleep_for = {
                let mut guard = self.state.lock();
                let now = Instant::now();
                let g_win = Duration::from_secs(global_rate.window_seconds);
                while let Some(&front) = guard.global.front() {
                    if now.duration_since(front) >= g_win {
                        guard.global.pop_front();
                    } else {
                        break;
                    }
                }
                let o_win = Duration::from_secs(op_rate.window_seconds);
                let g_wait = if guard.global.len() >= global_rate.limit {
                    guard.global.front().map(|&t| g_win.saturating_sub(now.duration_since(t)))
                } else {
                    None
                };
                let o_wait = {
                    let op_q = guard.per_op.entry(operation_id.to_string()).or_default();
                    while let Some(&front) = op_q.front() {
                        if now.duration_since(front) >= o_win {
                            op_q.pop_front();
                        } else {
                            break;
                        }
                    }
                    if op_q.len() >= op_rate.limit {
                        op_q.front().map(|&t| o_win.saturating_sub(now.duration_since(t)))
                    } else {
                        None
                    }
                };

                match (g_wait, o_wait) {
                    (None, None) => {
                        guard.global.push_back(now);
                        guard.per_op.entry(operation_id.to_string()).or_default().push_back(now);
                        return;
                    }
                    (Some(a), Some(b)) => a.max(b),
                    (Some(a), None) => a,
                    (None, Some(b)) => b,
                }
            };
            tokio::time::sleep(sleep_for.max(Duration::from_millis(15))).await;
        }
    }
}
