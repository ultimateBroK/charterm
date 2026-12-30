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

pub use crate::crypto::sha256_hex;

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
