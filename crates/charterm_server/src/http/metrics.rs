use crate::state::AppState;
use axum::extract::{Request, State};
use axum::http::HeaderValue;
use axum::middleware::Next;
use axum::response::Response;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Instant;

const LATENCY_BUCKET_BOUNDS_MS: [u64; 6] = [5, 25, 100, 250, 1000, 5000];
const NUM_BUCKETS: usize = 7; // 6 finite bounds + +Inf

#[derive(Debug, Clone, Copy, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LatencyPercentiles {
    pub p50_ms: u64,
    pub p95_ms: u64,
    pub p99_ms: u64,
}

pub struct ServerMetrics {
    req_id_seq: AtomicU64,
    pub http_requests_total: AtomicU64,
    pub http_errors_5xx_total: AtomicU64,
    http_duration_buckets: [AtomicU64; NUM_BUCKETS],
    pub sse_active_connections: AtomicU64,
    pub ws_reconnects_total: AtomicU64,
    pub mt5_mcp_latency_ms_last: AtomicU64,
    pub gate_rest_fallback_ms_total: AtomicU64,
    pub sqlite_lock_wait_ms_total: AtomicU64,
    pub signal_eval_latency_ms_last: AtomicU64,
    pub ai_tokens_total: AtomicU64,
    pub worker_restarts_total: AtomicU64,
}

impl Default for ServerMetrics {
    fn default() -> Self {
        Self::new()
    }
}

impl ServerMetrics {
    pub fn new() -> Self {
        Self {
            req_id_seq: AtomicU64::new(1),
            http_requests_total: AtomicU64::new(0),
            http_errors_5xx_total: AtomicU64::new(0),
            http_duration_buckets: std::array::from_fn(|_| AtomicU64::new(0)),
            sse_active_connections: AtomicU64::new(0),
            ws_reconnects_total: AtomicU64::new(0),
            mt5_mcp_latency_ms_last: AtomicU64::new(0),
            gate_rest_fallback_ms_total: AtomicU64::new(0),
            sqlite_lock_wait_ms_total: AtomicU64::new(0),
            signal_eval_latency_ms_last: AtomicU64::new(0),
            ai_tokens_total: AtomicU64::new(0),
            worker_restarts_total: AtomicU64::new(0),
        }
    }

    pub fn next_request_id(&self) -> String {
        let id = self.req_id_seq.fetch_add(1, Ordering::Relaxed);
        format!("req-{id}")
    }

    pub fn observe_http(&self, duration_ms: u64, status: u16) {
        self.http_requests_total.fetch_add(1, Ordering::Relaxed);
        if status >= 500 {
            self.http_errors_5xx_total.fetch_add(1, Ordering::Relaxed);
        }
        let idx = LATENCY_BUCKET_BOUNDS_MS
            .iter()
            .position(|&bound| duration_ms <= bound)
            .unwrap_or(LATENCY_BUCKET_BOUNDS_MS.len());
        self.http_duration_buckets[idx].fetch_add(1, Ordering::Relaxed);
    }

    pub fn percentile_ms(&self, quantile: f64) -> u64 {
        let counts: [u64; NUM_BUCKETS] =
            std::array::from_fn(|i| self.http_duration_buckets[i].load(Ordering::Relaxed));
        let total: u64 = counts.iter().sum();
        if total == 0 {
            return 0;
        }
        let target = ((total as f64) * quantile.clamp(0.0, 1.0)).ceil().max(1.0) as u64;
        let mut cumulative = 0u64;
        for (i, count) in counts.iter().enumerate() {
            cumulative += count;
            if cumulative >= target {
                return if i < LATENCY_BUCKET_BOUNDS_MS.len() {
                    LATENCY_BUCKET_BOUNDS_MS[i]
                } else {
                    *LATENCY_BUCKET_BOUNDS_MS.last().unwrap_or(&5000)
                };
            }
        }
        *LATENCY_BUCKET_BOUNDS_MS.last().unwrap_or(&5000)
    }

    pub fn latency_percentiles(&self) -> LatencyPercentiles {
        LatencyPercentiles {
            p50_ms: self.percentile_ms(0.50),
            p95_ms: self.percentile_ms(0.95),
            p99_ms: self.percentile_ms(0.99),
        }
    }

    pub fn render_prometheus(&self) -> String {
        let mut out = String::with_capacity(1024);
        let mut cumulative = 0u64;
        out.push_str("# HELP charterm_http_requests_total Total HTTP requests handled.\n");
        out.push_str("# TYPE charterm_http_requests_total counter\n");
        out.push_str(&format!(
            "charterm_http_requests_total {}\n",
            self.http_requests_total.load(Ordering::Relaxed)
        ));
        out.push_str("# TYPE charterm_http_errors_5xx_total counter\n");
        out.push_str(&format!(
            "charterm_http_errors_5xx_total {}\n",
            self.http_errors_5xx_total.load(Ordering::Relaxed)
        ));
        out.push_str("# TYPE charterm_http_request_duration_ms histogram\n");
        for (i, bound) in LATENCY_BUCKET_BOUNDS_MS.iter().enumerate() {
            cumulative += self.http_duration_buckets[i].load(Ordering::Relaxed);
            out.push_str(&format!(
                "charterm_http_request_duration_ms_bucket{{le=\"{bound}\"}} {cumulative}\n"
            ));
        }
        cumulative += self.http_duration_buckets[LATENCY_BUCKET_BOUNDS_MS.len()].load(Ordering::Relaxed);
        out.push_str(&format!(
            "charterm_http_request_duration_ms_bucket{{le=\"+Inf\"}} {cumulative}\n"
        ));
        out.push_str(&format!(
            "charterm_http_request_duration_ms_count {cumulative}\n"
        ));
        out.push_str("# TYPE charterm_sse_active_connections gauge\n");
        out.push_str(&format!(
            "charterm_sse_active_connections {}\n",
            self.sse_active_connections.load(Ordering::Relaxed)
        ));
        out.push_str("# TYPE charterm_ws_reconnects_total counter\n");
        out.push_str(&format!(
            "charterm_ws_reconnects_total {}\n",
            self.ws_reconnects_total.load(Ordering::Relaxed)
        ));
        out.push_str("# TYPE charterm_mt5_mcp_latency_ms gauge\n");
        out.push_str(&format!(
            "charterm_mt5_mcp_latency_ms {}\n",
            self.mt5_mcp_latency_ms_last.load(Ordering::Relaxed)
        ));
        out.push_str("# TYPE charterm_gate_rest_fallback_ms_total counter\n");
        out.push_str(&format!(
            "charterm_gate_rest_fallback_ms_total {}\n",
            self.gate_rest_fallback_ms_total.load(Ordering::Relaxed)
        ));
        out.push_str("# TYPE charterm_sqlite_lock_wait_ms_total counter\n");
        out.push_str(&format!(
            "charterm_sqlite_lock_wait_ms_total {}\n",
            self.sqlite_lock_wait_ms_total.load(Ordering::Relaxed)
        ));
        out.push_str("# TYPE charterm_signal_eval_latency_ms gauge\n");
        out.push_str(&format!(
            "charterm_signal_eval_latency_ms {}\n",
            self.signal_eval_latency_ms_last.load(Ordering::Relaxed)
        ));
        out.push_str("# TYPE charterm_ai_tokens_total counter\n");
        out.push_str(&format!(
            "charterm_ai_tokens_total {}\n",
            self.ai_tokens_total.load(Ordering::Relaxed)
        ));
        out.push_str("# TYPE charterm_worker_restarts_total counter\n");
        out.push_str(&format!(
            "charterm_worker_restarts_total {}\n",
            self.worker_restarts_total.load(Ordering::Relaxed)
        ));
        out
    }
}

fn access_log_enabled() -> bool {
    std::env::var("CHARTERM_ACCESS_LOG")
        .ok()
        .is_some_and(|v| v.trim() == "1")
}

pub async fn request_metrics_middleware(
    State(state): State<Arc<AppState>>,
    req: Request,
    next: Next,
) -> Response {
    let start = Instant::now();
    let method = req.method().as_str().to_string();
    let path = req.uri().path().to_string();
    let req_id = req
        .headers()
        .get("x-request-id")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty() && s.len() <= 128)
        .map(ToOwned::to_owned)
        .unwrap_or_else(|| state.metrics.next_request_id());

    let mut res = next.run(req).await;
    let duration_ms = start.elapsed().as_millis() as u64;
    let status = res.status().as_u16();
    state.metrics.observe_http(duration_ms, status);

    if let Ok(hv) = HeaderValue::from_str(&req_id) {
        res.headers_mut().insert("x-request-id", hv);
    }

    if access_log_enabled() && !path.starts_with("/assets/") && (path != "/healthz" || status >= 400)
    {
        let log_line = serde_json::json!({
            "ts": chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
            "level": if status >= 500 { "error" } else if status >= 400 { "warn" } else { "info" },
            "requestId": req_id,
            "method": method,
            "path": path,
            "status": status,
            "durationMs": duration_ms,
        });
        println!("{log_line}");
    }

    res
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn computes_percentiles_and_prometheus_exposition() {
        let m = ServerMetrics::new();
        for d in 1..=100u64 {
            m.observe_http(d, if d == 100 { 500 } else { 200 });
        }
        m.sse_active_connections.store(3, Ordering::Relaxed);

        let p = m.latency_percentiles();
        assert_eq!(p.p50_ms, 100);
        assert_eq!(p.p95_ms, 100);
        assert_eq!(p.p99_ms, 100);
        assert_eq!(m.http_requests_total.load(Ordering::Relaxed), 100);
        assert_eq!(m.http_errors_5xx_total.load(Ordering::Relaxed), 1);

        let text = m.render_prometheus();
        assert!(text.contains("charterm_http_requests_total 100"));
        assert!(text.contains("charterm_http_errors_5xx_total 1"));
        assert!(text.contains("charterm_sse_active_connections 3"));
        assert!(text.contains("charterm_http_request_duration_ms_bucket{le=\"+Inf\"} 100"));
    }
}
