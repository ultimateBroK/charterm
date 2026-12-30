use crate::db::main_db::MainDb;
use crate::http::guard::constant_time_eq;
use crate::market::freshness::FeedStatus;
use crate::propr::order_builder::{generate_ulid, ProprConditionalLegInput};
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

mod account_risk;
mod audit;
mod idempotency;
mod pre_trade;

pub use pre_trade::evaluate_pre_trade_safety;
pub use idempotency::normalize_idempotency_key;
pub use idempotency::canonical_order_request_hash;
pub use idempotency::lookup_idempotency_key;
pub use idempotency::reserve_idempotency_key;
pub use idempotency::release_idempotency_key;
pub use idempotency::store_idempotency_key;
pub use audit::append_audit_log;
pub use audit::list_recent_audit_logs;
pub use account_risk::compute_order_risk_pct;
pub use account_risk::order_stop_price;
#[cfg(test)]
use account_risk::resolve_position_stop_loss;
pub use account_risk::extract_account_risk_from_cache;
pub use account_risk::resolve_account_risk_for_order;

pub const SAFETY_CONFIG_KV_KEY: &str = "execution:safety:config";
pub const IDEMPOTENCY_TTL_MS: i64 = 24 * 60 * 60 * 1000;
const IDEMPOTENCY_IN_PROGRESS_STATUS: i64 = 0;
const MAX_IDEMPOTENCY_KEY_LEN: usize = 128;

#[rustfmt::skip]
const SHA256_K: [u32; 64] = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

fn sha256_bytes(data: &[u8]) -> [u8; 32] {
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
        0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];
    let bit_len = (data.len() as u64) * 8;
    let mut padded = Vec::with_capacity(data.len() + 72);
    padded.extend_from_slice(data);
    padded.push(0x80);
    while (padded.len() % 64) != 56 {
        padded.push(0);
    }
    padded.extend_from_slice(&bit_len.to_be_bytes());

    for block in padded.chunks_exact(64) {
        let mut w = [0u32; 64];
        for (slot, chunk) in w[..16].iter_mut().zip(block.chunks_exact(4)) {
            *slot = u32::from_be_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let temp1 = hh
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(SHA256_K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);
            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }
        h[0] = h[0].wrapping_add(a);
        h[1] = h[1].wrapping_add(b);
        h[2] = h[2].wrapping_add(c);
        h[3] = h[3].wrapping_add(d);
        h[4] = h[4].wrapping_add(e);
        h[5] = h[5].wrapping_add(f);
        h[6] = h[6].wrapping_add(g);
        h[7] = h[7].wrapping_add(hh);
    }

    let mut out = [0u8; 32];
    for (i, word) in h.iter().enumerate() {
        out[i * 4..(i + 1) * 4].copy_from_slice(&word.to_be_bytes());
    }
    out
}

pub fn sha256_hex(data: &[u8]) -> String {
    let bytes = sha256_bytes(data);
    let mut out = String::with_capacity(64);
    for b in bytes {
        use std::fmt::Write;
        let _ = write!(&mut out, "{b:02x}");
    }
    out
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SafetyConfig {
    pub kill_switch: bool,
    pub max_quote_age_ms: i64,
    pub max_deviation_bps: f64,
    pub max_spread_bps: f64,
    pub max_open_risk_pct: f64,
    pub max_daily_loss_pct: f64,
}

impl Default for SafetyConfig {
    fn default() -> Self {
        Self {
            kill_switch: false,
            max_quote_age_ms: 10_000,
            max_deviation_bps: 150.0,
            max_spread_bps: 80.0,
            max_open_risk_pct: 5.0,
            max_daily_loss_pct: 3.0,
        }
    }
}

#[derive(Debug, Clone)]
pub struct SafetyCheckInput {
    pub reduce_only: bool,
    pub close_position: bool,
    pub quote_status: FeedStatus,
    pub quote_age_ms: Option<i64>,
    pub reference_price: Option<f64>,
    pub requested_price: Option<f64>,
    pub spread_bps: Option<f64>,
    pub open_risk_pct: Option<f64>,
    pub daily_loss_used_pct: Option<f64>,
    pub order_risk_pct: Option<f64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "verdict", rename_all = "SCREAMING_SNAKE_CASE")]
pub enum SafetyVerdict {
    Allow,
    Block {
        code: &'static str,
        status: u16,
        reason: String,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct FillReconciliation {
    pub fill_status: String,
    pub filled_qty: f64,
    pub filled_price: Option<f64>,
    pub remaining_qty: f64,
    pub discrepancy: Option<String>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct AccountRiskSnapshot {
    pub daily_loss_used_pct: Option<f64>,
    /// True stop-loss risk % across all open positions relative to equity (never margin utilization).
    pub open_risk_pct: Option<f64>,
    /// Margin utilization % across open positions relative to equity (kept separate from SL risk).
    pub open_margin_pct: Option<f64>,
    pub equity: Option<f64>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum IdempotencyLookup {
    Miss,
    Replay {
        status_code: u16,
        response_json: Value,
    },
    Conflict {
        stored_hash: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum IdempotencyReservation {
    Reserved,
    Replay {
        status_code: u16,
        response_json: Value,
    },
    Conflict {
        stored_hash: String,
    },
    InProgress,
}

#[derive(Debug, Clone)]
pub struct AuditLogEntry<'a> {
    pub idempotency_key: Option<&'a str>,
    pub venue: &'a str,
    pub account_id: &'a str,
    pub symbol: &'a str,
    pub side: &'a str,
    pub order_kind: &'a str,
    pub quantity: f64,
    pub requested_price: Option<f64>,
    pub filled_price: Option<f64>,
    pub filled_qty: Option<f64>,
    pub status: &'a str,
    pub rail_blocked_reason: Option<&'a str>,
    pub response_json: Option<&'a Value>,
    pub created_at_ms: i64,
}

pub fn validate_safety_config(cfg: &SafetyConfig) -> Result<(), String> {
    if cfg.max_quote_age_ms <= 0 || cfg.max_quote_age_ms > 3_600_000 {
        return Err("maxQuoteAgeMs must be between 1 and 3600000".to_string());
    }
    if !cfg.max_deviation_bps.is_finite()
        || cfg.max_deviation_bps <= 0.0
        || cfg.max_deviation_bps > 10_000.0
    {
        return Err("maxDeviationBps must be finite and in (0, 10000]".to_string());
    }
    if !cfg.max_spread_bps.is_finite()
        || cfg.max_spread_bps <= 0.0
        || cfg.max_spread_bps > 10_000.0
    {
        return Err("maxSpreadBps must be finite and in (0, 10000]".to_string());
    }
    if !cfg.max_open_risk_pct.is_finite()
        || cfg.max_open_risk_pct <= 0.0
        || cfg.max_open_risk_pct > 100.0
    {
        return Err("maxOpenRiskPct must be finite and in (0, 100]".to_string());
    }
    if !cfg.max_daily_loss_pct.is_finite()
        || cfg.max_daily_loss_pct <= 0.0
        || cfg.max_daily_loss_pct > 100.0
    {
        return Err("maxDailyLossPct must be finite and in (0, 100]".to_string());
    }
    Ok(())
}

pub fn is_env_kill_switch_active() -> bool {
    std::env::var("CHARTERM_KILL_SWITCH")
        .ok()
        .is_some_and(|v| matches!(v.trim().to_ascii_lowercase().as_str(), "1" | "true" | "yes" | "on"))
}

pub fn load_safety_config_with_env(db: &MainDb, env_kill_switch: bool) -> (SafetyConfig, bool) {
    let mut cfg = match db.kv_get(SAFETY_CONFIG_KV_KEY) {
        Ok(Some(raw)) => match serde_json::from_str::<SafetyConfig>(&raw) {
            Ok(parsed) if validate_safety_config(&parsed).is_ok() => parsed,
            _ => SafetyConfig {
                kill_switch: true,
                ..SafetyConfig::default()
            },
        },
        Ok(None) => SafetyConfig::default(),
        Err(_) => SafetyConfig {
            kill_switch: true,
            ..SafetyConfig::default()
        },
    };
    if env_kill_switch {
        cfg.kill_switch = true;
    }
    (cfg, env_kill_switch)
}

pub fn load_safety_config(db: &MainDb) -> (SafetyConfig, bool) {
    load_safety_config_with_env(db, is_env_kill_switch_active())
}

pub fn save_safety_config(db: &MainDb, cfg: &SafetyConfig) -> Result<(), String> {
    validate_safety_config(cfg)?;
    let raw = serde_json::to_string(cfg).map_err(|e| e.to_string())?;
    let now_iso = chrono::Utc::now().to_rfc3339();
    db.kv_set(SAFETY_CONFIG_KV_KEY, &raw, &now_iso)
}

fn parse_opt_f64(val: &Value) -> Option<f64> {
    val.as_f64()
        .or_else(|| val.as_str().and_then(|s| s.trim().parse::<f64>().ok()))
        .filter(|x| x.is_finite())
}

pub fn reconcile_order_fill(requested_qty: f64, venue_response: &Value) -> FillReconciliation {
    let safe_req = if requested_qty.is_finite() && requested_qty > 0.0 {
        requested_qty
    } else {
        0.0
    };
    let orders_slice: Vec<&Value> = if let Some(arr) = venue_response.get("data").and_then(|v| v.as_array()) {
        arr.iter().collect()
    } else if let Some(arr) = venue_response.as_array() {
        arr.iter().collect()
    } else if venue_response.is_object() {
        vec![venue_response]
    } else {
        Vec::new()
    };

    let mut total_filled = 0.0_f64;
    let mut weighted_px_sum = 0.0_f64;
    let mut priced_qty = 0.0_f64;
    let mut saw_rejected = false;
    let mut saw_open = false;
    let mut saw_filled = false;

    for ord in orders_slice {
        let status = ord
            .get("status")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        match status.as_str() {
            "rejected" | "cancelled" | "canceled" | "expired" | "failed" => saw_rejected = true,
            "open" | "pending" | "new" | "accepted" | "partially_filled" => saw_open = true,
            "filled" => saw_filled = true,
            _ => {}
        }

        let filled_opt = ord
            .get("filledQuantity")
            .or_else(|| ord.get("filledQty"))
            .or_else(|| ord.get("executedQty"))
            .or_else(|| ord.get("filled"))
            .and_then(parse_opt_f64)
            .filter(|q| *q >= 0.0);

        let qty = filled_opt.unwrap_or(0.0);
        if qty > 0.0 {
            total_filled += qty;
            let px_opt = ord
                .get("avgFillPrice")
                .or_else(|| ord.get("averageFillPrice"))
                .or_else(|| ord.get("filledPrice"))
                .or_else(|| ord.get("avgPrice"))
                .or_else(|| ord.get("price"))
                .and_then(parse_opt_f64)
                .filter(|p| *p > 0.0);
            if let Some(px) = px_opt {
                weighted_px_sum += px * qty;
                priced_qty += qty;
            }
        }
    }

    let filled_price = if priced_qty > 0.0 {
        Some(weighted_px_sum / priced_qty)
    } else {
        None
    };

    let eps = 1e-9;
    let remaining_qty = (safe_req - total_filled).max(0.0);
    let (fill_status, discrepancy) = if safe_req > 0.0 && total_filled >= safe_req - eps {
        let disc = if total_filled > safe_req + eps {
            Some(format!("Overfill: {total_filled}/{safe_req}"))
        } else {
            None
        };
        ("filled".to_string(), disc)
    } else if total_filled > eps {
        (
            "partially_filled".to_string(),
            Some(format!("Partial fill: {total_filled}/{safe_req}")),
        )
    } else if saw_rejected && !saw_open && !saw_filled {
        ("rejected".to_string(), Some("Venue rejected or cancelled order".to_string()))
    } else if saw_filled && safe_req > 0.0 {
        (
            "unknown".to_string(),
            Some("Venue reported filled without filledQuantity".to_string()),
        )
    } else if saw_open {
        ("open".to_string(), None)
    } else {
        ("unknown".to_string(), None)
    };

    FillReconciliation {
        fill_status,
        filled_qty: total_filled,
        filled_price,
        remaining_qty,
        discrepancy,
    }
}

#[cfg(test)]
mod tests;
