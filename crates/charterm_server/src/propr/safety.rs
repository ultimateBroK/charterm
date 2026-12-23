use crate::db::main_db::MainDb;
use crate::http::guard::constant_time_eq;
use crate::market::freshness::FeedStatus;
use crate::propr::order_builder::{generate_ulid, ProprConditionalLegInput};
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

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

pub fn normalize_idempotency_key(raw: Option<&str>) -> Result<Option<String>, String> {
    let Some(s) = raw else {
        return Ok(None);
    };
    let trimmed = s.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if trimmed.len() > MAX_IDEMPOTENCY_KEY_LEN {
        return Err(format!(
            "Idempotency key exceeds maximum length ({MAX_IDEMPOTENCY_KEY_LEN} chars)"
        ));
    }
    if trimmed.chars().any(|c| c.is_control()) {
        return Err("Idempotency key must not contain control characters".to_string());
    }
    Ok(Some(trimmed.to_string()))
}

fn norm_f64_for_hash(v: f64) -> String {
    if !v.is_finite() {
        return "NON_FINITE".to_string();
    }
    let clean = if v == 0.0 { 0.0 } else { v };
    format!("{clean:.12}")
}

#[allow(clippy::too_many_arguments)]
pub fn canonical_order_request_hash(
    account_id: &str,
    symbol: &str,
    order_kind: &str,
    side: &str,
    quantity: f64,
    limit_price: Option<f64>,
    time_in_force: Option<&str>,
    reduce_only: bool,
    close_position: bool,
    position_side: Option<&str>,
    position_id: Option<&str>,
    conditional_legs: &[ProprConditionalLegInput],
) -> String {
    let mut legs_canon: Vec<(String, String, Option<String>, String)> = conditional_legs
        .iter()
        .map(|leg| {
            (
                leg.kind.trim().to_ascii_lowercase(),
                norm_f64_for_hash(leg.trigger_price),
                leg.limit_price.map(norm_f64_for_hash),
                norm_f64_for_hash(leg.quantity),
            )
        })
        .collect();
    legs_canon.sort();
    let legs_json: Vec<Value> = legs_canon
        .into_iter()
        .map(|(kind, trigger_price, limit_price, quantity)| {
            json!({
                "kind": kind,
                "triggerPrice": trigger_price,
                "limitPrice": limit_price,
                "quantity": quantity,
            })
        })
        .collect();
    let canonical = json!({
        "accountId": account_id.trim(),
        "symbol": symbol.trim().to_ascii_uppercase(),
        "orderKind": order_kind.trim().to_ascii_lowercase(),
        "side": side.trim().to_ascii_lowercase(),
        "quantity": norm_f64_for_hash(quantity),
        "limitPrice": limit_price.map(norm_f64_for_hash),
        "timeInForce": time_in_force
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| s.to_ascii_lowercase()),
        "reduceOnly": reduce_only,
        "closePosition": close_position,
        "positionSide": position_side
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| s.to_ascii_lowercase()),
        "positionId": position_id
            .map(str::trim)
            .filter(|s| !s.is_empty()),
        "conditionalLegs": legs_json,
    });
    sha256_hex(canonical.to_string().as_bytes())
}

pub fn evaluate_pre_trade_safety(cfg: &SafetyConfig, input: &SafetyCheckInput) -> SafetyVerdict {
    // Risk-reducing exits ALWAYS bypass kill switch and opening-only rails.
    // Strictly require reduce_only (close_position without reduce_only must NOT bypass).
    if input.reduce_only {
        return SafetyVerdict::Allow;
    }

    if let Err(reason) = validate_safety_config(cfg) {
        return SafetyVerdict::Block {
            code: "SAFETY_CONFIG_INVALID",
            status: 503,
            reason,
        };
    }

    if cfg.kill_switch {
        return SafetyVerdict::Block {
            code: "KILL_SWITCH_ACTIVE",
            status: 423,
            reason: "Execution kill switch is active; only reduce-only/close orders are allowed."
                .to_string(),
        };
    }

    if matches!(
        input.quote_status,
        FeedStatus::Disconnected | FeedStatus::Stale | FeedStatus::MarketClosed | FeedStatus::Replay
    ) {
        return SafetyVerdict::Block {
            code: "STALE_QUOTE",
            status: 503,
            reason: format!("Live quote unavailable (status: {:?}).", input.quote_status),
        };
    }
    match input.quote_age_ms {
        None => {
            return SafetyVerdict::Block {
                code: "STALE_QUOTE",
                status: 503,
                reason: "Missing live quote timestamp/age.".to_string(),
            };
        }
        Some(age) if age < 0 || age > cfg.max_quote_age_ms => {
            return SafetyVerdict::Block {
                code: "STALE_QUOTE",
                status: 503,
                reason: format!(
                    "Quote age ({age}ms) exceeds maxQuoteAgeMs ({}ms).",
                    cfg.max_quote_age_ms
                ),
            };
        }
        Some(_) => {}
    }

    let spread = match input.spread_bps {
        Some(v) => v,
        None => {
            return SafetyVerdict::Block {
                code: "ABNORMAL_SPREAD",
                status: 503,
                reason: "Missing live bid/ask spread reading.".to_string(),
            };
        }
    };
    if !spread.is_finite() || spread < 0.0 {
        return SafetyVerdict::Block {
            code: "ABNORMAL_SPREAD",
            status: 422,
            reason: "Invalid spread reading.".to_string(),
        };
    }
    if spread > cfg.max_spread_bps {
        return SafetyVerdict::Block {
            code: "ABNORMAL_SPREAD",
            status: 422,
            reason: format!(
                "Spread ({spread:.2} bps) exceeds maxSpreadBps ({:.2} bps).",
                cfg.max_spread_bps
            ),
        };
    }

    if let Some(req_px) = input.requested_price {
        if !req_px.is_finite() || req_px <= 0.0 {
            return SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                status: 422,
                reason: "Requested price must be finite and positive.".to_string(),
            };
        }
        let Some(ref_px) = input.reference_price else {
            return SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                status: 422,
                reason: "Missing live reference price for deviation check.".to_string(),
            };
        };
        if !ref_px.is_finite() || ref_px <= 0.0 {
            return SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                status: 422,
                reason: "Reference price must be finite and positive.".to_string(),
            };
        }
        let dev_bps = ((req_px - ref_px).abs() / ref_px) * 10_000.0;
        if !dev_bps.is_finite() || dev_bps > cfg.max_deviation_bps {
            return SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                status: 422,
                reason: format!(
                    "Price deviation ({dev_bps:.2} bps) exceeds maxDeviationBps ({:.2} bps).",
                    cfg.max_deviation_bps
                ),
            };
        }
    } else if let Some(ref_px) = input.reference_price {
        if !ref_px.is_finite() || ref_px <= 0.0 {
            return SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                status: 422,
                reason: "Reference price must be finite and positive.".to_string(),
            };
        }
    }

    let daily_loss = match input.daily_loss_used_pct {
        Some(v) => v,
        None => {
            return SafetyVerdict::Block {
                code: "DAILY_LOSS_CAP",
                status: 403,
                reason: "Missing account daily loss usage metric.".to_string(),
            };
        }
    };
    if !daily_loss.is_finite() || daily_loss < 0.0 {
        return SafetyVerdict::Block {
            code: "DAILY_LOSS_CAP",
            status: 403,
            reason: "Invalid daily loss metric.".to_string(),
        };
    }
    if daily_loss >= cfg.max_daily_loss_pct {
        return SafetyVerdict::Block {
            code: "DAILY_LOSS_CAP",
            status: 403,
            reason: format!(
                "Daily loss used ({daily_loss:.2}%) reached maxDailyLossPct ({:.2}%).",
                cfg.max_daily_loss_pct
            ),
        };
    }

    let (open, order) = match (input.open_risk_pct, input.order_risk_pct) {
        (Some(o), Some(r)) => (o, r),
        _ => {
            return SafetyVerdict::Block {
                code: "OPEN_RISK_CAP",
                status: 403,
                reason: "Missing open or order risk metric (attach SL leg and refresh account equity).".to_string(),
            };
        }
    };
    if !open.is_finite() || open < 0.0 || !order.is_finite() || order < 0.0 {
        return SafetyVerdict::Block {
            code: "OPEN_RISK_CAP",
            status: 403,
            reason: "Invalid open/order risk metric.".to_string(),
        };
    }
    let projected = open + order;
    if !projected.is_finite() || projected > cfg.max_open_risk_pct {
        return SafetyVerdict::Block {
            code: "OPEN_RISK_CAP",
            status: 403,
            reason: format!(
                "Projected open risk ({projected:.2}%) exceeds maxOpenRiskPct ({:.2}%).",
                cfg.max_open_risk_pct
            ),
        };
    }

    SafetyVerdict::Allow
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

pub fn lookup_idempotency_key(
    db: &MainDb,
    key: &str,
    request_hash: &str,
    now_ms: i64,
) -> Result<IdempotencyLookup, String> {
    let row: Option<(String, i64, String, i64)> = db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT request_hash, status_code, response_json, expires_at_ms
                 FROM execution_idempotency_keys WHERE key = ?1",
            )
            .map_err(|e| e.to_string())?;
        stmt.query_row(params![key], |r| {
            Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?))
        })
        .optional()
        .map_err(|e| e.to_string())
    })?;

    let Some((stored_hash, status_code, response_raw, expires_at_ms)) = row else {
        return Ok(IdempotencyLookup::Miss);
    };
    if expires_at_ms <= now_ms {
        return Ok(IdempotencyLookup::Miss);
    }
    if constant_time_eq(stored_hash.as_bytes(), request_hash.as_bytes()) {
        if status_code == IDEMPOTENCY_IN_PROGRESS_STATUS {
            return Ok(IdempotencyLookup::Miss);
        }
        let response_json = serde_json::from_str::<Value>(&response_raw)
            .unwrap_or_else(|_| json!({ "raw": response_raw }));
        let code = u16::try_from(status_code).unwrap_or(200);
        Ok(IdempotencyLookup::Replay {
            status_code: code,
            response_json,
        })
    } else {
        Ok(IdempotencyLookup::Conflict { stored_hash })
    }
}

pub fn reserve_idempotency_key(
    db: &MainDb,
    key: &str,
    request_hash: &str,
    now_ms: i64,
    ttl_ms: i64,
) -> Result<IdempotencyReservation, String> {
    let safe_ttl = ttl_ms.max(1_000);
    let expires_at_ms = now_ms.saturating_add(safe_ttl);
    db.with_conn(|conn| {
        conn.execute_batch("BEGIN IMMEDIATE")
            .map_err(|e| e.to_string())?;
        let res = (|| -> Result<IdempotencyReservation, String> {
            {
                let mut prune = conn
                    .prepare_cached("DELETE FROM execution_idempotency_keys WHERE expires_at_ms <= ?1")
                    .map_err(|e| e.to_string())?;
                prune.execute(params![now_ms]).map_err(|e| e.to_string())?;
            }
            let inserted = {
                let mut ins = conn
                    .prepare_cached(
                        "INSERT OR IGNORE INTO execution_idempotency_keys
                         (key, request_hash, status_code, response_json, created_at_ms, expires_at_ms)
                         VALUES (?1, ?2, ?3, '{}', ?4, ?5)",
                    )
                    .map_err(|e| e.to_string())?;
                ins.execute(params![
                    key,
                    request_hash,
                    IDEMPOTENCY_IN_PROGRESS_STATUS,
                    now_ms,
                    expires_at_ms
                ])
                .map_err(|e| e.to_string())?
            };
            if inserted == 1 {
                return Ok(IdempotencyReservation::Reserved);
            }
            let row: Option<(String, i64, String)> = {
                let mut sel = conn
                    .prepare_cached(
                        "SELECT request_hash, status_code, response_json
                         FROM execution_idempotency_keys WHERE key = ?1",
                    )
                    .map_err(|e| e.to_string())?;
                sel.query_row(params![key], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
                    .optional()
                    .map_err(|e| e.to_string())?
            };
            let Some((stored_hash, status_code, response_raw)) = row else {
                return Err("Idempotency reservation vanished inside transaction".to_string());
            };
            if !constant_time_eq(stored_hash.as_bytes(), request_hash.as_bytes()) {
                return Ok(IdempotencyReservation::Conflict { stored_hash });
            }
            if status_code == IDEMPOTENCY_IN_PROGRESS_STATUS {
                return Ok(IdempotencyReservation::InProgress);
            }
            let response_json = serde_json::from_str::<Value>(&response_raw)
                .unwrap_or_else(|_| json!({ "raw": response_raw }));
            let code = u16::try_from(status_code).unwrap_or(200);
            Ok(IdempotencyReservation::Replay {
                status_code: code,
                response_json,
            })
        })();
        match res {
            Ok(val) => {
                conn.execute_batch("COMMIT").map_err(|e| e.to_string())?;
                Ok(val)
            }
            Err(err) => {
                let _ = conn.execute_batch("ROLLBACK");
                Err(err)
            }
        }
    })
}

pub fn release_idempotency_key(db: &MainDb, key: &str, request_hash: &str) -> Result<(), String> {
    db.with_conn(|conn| {
        let mut del = conn
            .prepare_cached(
                "DELETE FROM execution_idempotency_keys
                 WHERE key = ?1 AND request_hash = ?2 AND status_code = ?3",
            )
            .map_err(|e| e.to_string())?;
        del.execute(params![key, request_hash, IDEMPOTENCY_IN_PROGRESS_STATUS])
            .map_err(|e| e.to_string())?;
        Ok(())
    })
}

pub fn store_idempotency_key(
    db: &MainDb,
    key: &str,
    request_hash: &str,
    status_code: u16,
    response_json: &Value,
    now_ms: i64,
    ttl_ms: i64,
) -> Result<(), String> {
    let safe_ttl = ttl_ms.max(1_000);
    let expires_at_ms = now_ms.saturating_add(safe_ttl);
    let raw_json = serde_json::to_string(response_json).map_err(|e| e.to_string())?;
    db.with_conn(|conn| {
        conn.execute_batch("BEGIN IMMEDIATE")
            .map_err(|e| e.to_string())?;
        let res = (|| -> Result<(), String> {
            {
                let mut prune = conn
                    .prepare_cached("DELETE FROM execution_idempotency_keys WHERE expires_at_ms <= ?1")
                    .map_err(|e| e.to_string())?;
                prune.execute(params![now_ms]).map_err(|e| e.to_string())?;
            }
            let updated = {
                let mut upd = conn
                    .prepare_cached(
                        "UPDATE execution_idempotency_keys
                         SET status_code = ?3, response_json = ?4, created_at_ms = ?5, expires_at_ms = ?6
                         WHERE key = ?1 AND request_hash = ?2",
                    )
                    .map_err(|e| e.to_string())?;
                upd.execute(params![
                    key,
                    request_hash,
                    i64::from(status_code),
                    raw_json,
                    now_ms,
                    expires_at_ms
                ])
                .map_err(|e| e.to_string())?
            };
            if updated == 1 {
                return Ok(());
            }
            let inserted = {
                let mut ins = conn
                    .prepare_cached(
                        "INSERT OR IGNORE INTO execution_idempotency_keys
                         (key, request_hash, status_code, response_json, created_at_ms, expires_at_ms)
                         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                    )
                    .map_err(|e| e.to_string())?;
                ins.execute(params![
                    key,
                    request_hash,
                    i64::from(status_code),
                    raw_json,
                    now_ms,
                    expires_at_ms
                ])
                .map_err(|e| e.to_string())?
            };
            if inserted == 0 {
                return Err(format!(
                    "Idempotency key '{key}' hash mismatch: refusing to overwrite"
                ));
            }
            Ok(())
        })();
        match res {
            Ok(()) => conn.execute_batch("COMMIT").map_err(|e| e.to_string()),
            Err(err) => {
                let _ = conn.execute_batch("ROLLBACK");
                Err(err)
            }
        }
    })
}

pub fn append_audit_log(db: &MainDb, entry: &AuditLogEntry<'_>) -> Result<String, String> {
    let id = format!("aud_{}", generate_ulid(entry.created_at_ms));
    let response_raw = entry
        .response_json
        .map(serde_json::to_string)
        .transpose()
        .map_err(|e| e.to_string())?;
    db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "INSERT INTO execution_audit_log (
                   id, idempotency_key, venue, account_id, symbol, side, order_kind,
                   quantity, requested_price, filled_price, filled_qty, status,
                   rail_blocked_reason, response_json, created_at_ms
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)",
            )
            .map_err(|e| e.to_string())?;
        stmt.execute(params![
            id,
            entry.idempotency_key,
            entry.venue,
            entry.account_id,
            entry.symbol,
            entry.side,
            entry.order_kind,
            entry.quantity,
            entry.requested_price,
            entry.filled_price,
            entry.filled_qty,
            entry.status,
            entry.rail_blocked_reason,
            response_raw,
            entry.created_at_ms,
        ])
        .map_err(|e| e.to_string())?;
        Ok(id)
    })
}

pub fn list_recent_audit_logs(db: &MainDb, limit: usize) -> Result<Vec<Value>, String> {
    let clamped = i64::try_from(limit.clamp(1, 200)).unwrap_or(50);
    db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT id, idempotency_key, venue, account_id, symbol, side, order_kind,
                        quantity, requested_price, filled_price, filled_qty, status,
                        rail_blocked_reason, response_json, created_at_ms
                 FROM execution_audit_log
                 ORDER BY created_at_ms DESC, rowid DESC
                 LIMIT ?1",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![clamped], |r| {
                let raw_resp: Option<String> = r.get(13)?;
                let resp_val = raw_resp
                    .as_deref()
                    .and_then(|s| serde_json::from_str::<Value>(s).ok())
                    .unwrap_or(Value::Null);
                Ok(json!({
                    "id": r.get::<_, String>(0)?,
                    "idempotencyKey": r.get::<_, Option<String>>(1)?,
                    "venue": r.get::<_, String>(2)?,
                    "accountId": r.get::<_, String>(3)?,
                    "symbol": r.get::<_, String>(4)?,
                    "side": r.get::<_, String>(5)?,
                    "orderKind": r.get::<_, String>(6)?,
                    "quantity": r.get::<_, f64>(7)?,
                    "requestedPrice": r.get::<_, Option<f64>>(8)?,
                    "filledPrice": r.get::<_, Option<f64>>(9)?,
                    "filledQty": r.get::<_, Option<f64>>(10)?,
                    "status": r.get::<_, String>(11)?,
                    "railBlockedReason": r.get::<_, Option<String>>(12)?,
                    "responseJson": resp_val,
                    "createdAtMs": r.get::<_, i64>(14)?,
                }))
            })
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    })
}

pub fn compute_order_risk_pct(
    quantity: f64,
    entry_price: Option<f64>,
    stop_loss_price: Option<f64>,
    equity: Option<f64>,
) -> Option<f64> {
    let eq = equity.filter(|v| v.is_finite() && *v > 0.0)?;
    if !quantity.is_finite() || quantity <= 0.0 {
        return None;
    }
    let entry = entry_price.filter(|v| v.is_finite() && *v > 0.0)?;
    let sl = stop_loss_price.filter(|v| v.is_finite() && *v > 0.0)?;
    let risk_usd = (entry - sl).abs() * quantity;
    let pct = (risk_usd / eq) * 100.0;
    pct.is_finite().then_some(pct.max(0.0))
}

// A protective stop only caps risk for its unfilled quantity. Use the
// furthest protective level as a conservative bound for overlapping stops.
fn covered_stop(quantity: f64, long: bool, legs: impl Iterator<Item = (f64, f64)>) -> Option<f64> {
    let mut covered = 0.0;
    let mut worst: Option<f64> = None;
    for (qty, price) in legs {
        if !qty.is_finite() || qty <= 0.0 || !price.is_finite() || price <= 0.0 {
            return None;
        }
        covered += qty;
        worst = Some(match worst {
            None => price,
            Some(old) if long => old.min(price),
            Some(old) => old.max(price),
        });
    }
    worst.filter(|_| covered.is_finite() && covered >= quantity * (1.0 - 1e-12))
}

pub fn order_stop_price(
    quantity: f64,
    side: &str,
    entry: Option<f64>,
    legs: &[ProprConditionalLegInput],
) -> Option<f64> {
    let long = side.eq_ignore_ascii_case("buy");
    let entry = entry?;
    let stops = legs.iter().filter(|leg| leg.kind == "sl");
    if stops.clone().any(|leg| {
        if long {
            leg.trigger_price >= entry
        } else {
            leg.trigger_price <= entry
        }
    }) {
        return None;
    }
    covered_stop(
        quantity,
        long,
        stops.map(|leg| (leg.quantity, leg.trigger_price)),
    )
}

fn resolve_position_stop_loss(
    position: &Value,
    open_orders: &[Value],
    qty: f64,
    unique_position: bool,
) -> Option<f64> {
    if let Some(sl) = parse_opt_f64(&position["stopLoss"])
        .or_else(|| parse_opt_f64(&position["stopLossPrice"]))
        .filter(|v| *v > 0.0)
    {
        return Some(sl);
    }
    let pos_asset = position["asset"]
        .as_str()
        .or_else(|| position["symbol"].as_str())
        .map(|s| s.trim().to_ascii_uppercase())
        .filter(|s| !s.is_empty())?;
    let pos_side = position["positionSide"]
        .as_str()
        .or_else(|| position["side"].as_str())
        .map(|s| s.trim().to_ascii_lowercase());
    let expected_sl_side = match pos_side.as_deref() {
        Some("long" | "buy") => "sell",
        Some("short" | "sell") => "buy",
        _ => return None,
    };
    let mut candidate_sls = Vec::new();
    let mut seen = std::collections::HashSet::new();
    for ord in open_orders {
        let ord_asset = ord["asset"]
            .as_str()
            .or_else(|| ord["symbol"].as_str())
            .map(|s| s.trim().to_ascii_uppercase());
        if ord_asset.as_deref() != Some(pos_asset.as_str()) {
            continue;
        }
        let reduce_only = ord["reduceOnly"].as_bool().unwrap_or(false)
            || ord["isReduceOnly"].as_bool().unwrap_or(false);
        if !reduce_only {
            continue;
        }
        if !ord["side"]
            .as_str()
            .is_some_and(|s| s.eq_ignore_ascii_case(expected_sl_side))
        {
            continue;
        }
        if let Some(pid) = ord["positionId"].as_str() {
            if position["positionId"].as_str() != Some(pid) {
                continue;
            }
        } else if !unique_position {
            continue;
        }
        if let Some(id) = ord["orderId"].as_str() {
            if !seen.insert(id) {
                continue;
            }
        }
        let kind = ord["orderKind"]
            .as_str()
            .or_else(|| ord["orderType"].as_str())
            .or_else(|| ord["type"].as_str())
            .or_else(|| ord["kind"].as_str())
            .unwrap_or("")
            .trim()
            .to_ascii_lowercase();
        let is_sl_kind = kind == "sl"
            || kind == "stop_loss"
            || kind == "stop"
            || kind == "stop_market"
            || kind == "stop_limit";
        if !is_sl_kind {
            continue;
        }
        if let Some(trig) = parse_opt_f64(&ord["triggerPrice"])
            .or_else(|| parse_opt_f64(&ord["stopPrice"]))
            .filter(|v| *v > 0.0)
        {
            let remaining = if ord["closePosition"] == true {
                qty
            } else if let Some(left) = parse_opt_f64(&ord["remainingQuantity"]) {
                left
            } else {
                let filled = parse_opt_f64(&ord["filledQuantity"])
                    .or_else(|| parse_opt_f64(&ord["filledQty"]));
                if ord["status"] == "partially_filled" && filled.is_none() {
                    continue;
                }
                let filled = filled.unwrap_or(0.0);
                if filled < 0.0 {
                    continue;
                }
                parse_opt_f64(&ord["quantity"])? - filled
            };
            if remaining > 0.0 {
                candidate_sls.push((remaining, trig));
            }
        }
    }
    covered_stop(qty, expected_sl_side == "sell", candidate_sls.into_iter())
}

pub fn extract_account_risk_from_cache(
    cache: Option<&Value>,
    account_id: &str,
) -> AccountRiskSnapshot {
    let Some(snap) = cache else {
        return AccountRiskSnapshot::default();
    };
    if snap["selectedAccountId"].as_str() != Some(account_id.trim()) {
        return AccountRiskSnapshot::default();
    }
    let risk = &snap["derivedRisk"];
    if risk.is_null() {
        return AccountRiskSnapshot::default();
    }
    let daily_loss_used_pct = parse_opt_f64(&risk["dailyLossUsedPct"]).filter(|v| *v >= 0.0);
    let equity = parse_opt_f64(&risk["equity"]).filter(|eq| *eq > 0.0);
    let open_orders = snap["openOrders"]
        .as_array()
        .map(Vec::as_slice)
        .unwrap_or(&[]);
    let positions = snap["derivedPositions"].as_array();

    let open_margin_pct = equity.and_then(|eq| {
        let margin_used_sum = positions
            .map(|arr| {
                arr.iter()
                    .filter_map(|p| parse_opt_f64(&p["marginUsed"]).filter(|m| *m >= 0.0))
                    .sum::<f64>()
            })
            .unwrap_or(0.0);
        let pct = (margin_used_sum / eq) * 100.0;
        pct.is_finite().then_some(pct.max(0.0))
    });

    let open_risk_pct = equity.and_then(|eq| {
        if snap["positionsUnavailable"] == true {
            return None;
        }
        let arr = positions?;
        if arr.is_empty() {
            return Some(0.0);
        }
        let mut total_risk_usd = 0.0_f64;
        for pos in arr {
            let qty = parse_opt_f64(&pos["quantity"]).map(f64::abs).filter(|q| *q > 0.0)?;
            let entry = parse_opt_f64(&pos["entryPrice"]).filter(|e| *e > 0.0)?;
            let unique_position = arr
                .iter()
                .filter(|other| {
                    other["asset"] == pos["asset"] && other["positionSide"] == pos["positionSide"]
                })
                .count()
                == 1;
            let sl = resolve_position_stop_loss(pos, open_orders, qty, unique_position)?;
            let side = pos["positionSide"]
                .as_str()
                .or_else(|| pos["side"].as_str())
                .map(|s| s.trim().to_ascii_lowercase());
            let dist = match side.as_deref() {
                Some("long" | "buy") => (entry - sl).max(0.0),
                Some("short" | "sell") => (sl - entry).max(0.0),
                _ => (entry - sl).abs(),
            };
            total_risk_usd += dist * qty;
        }
        let pct = (total_risk_usd / eq) * 100.0;
        pct.is_finite().then_some(pct.max(0.0))
    });

    AccountRiskSnapshot {
        daily_loss_used_pct,
        open_risk_pct,
        open_margin_pct,
        equity,
    }
}

pub fn resolve_account_risk_for_order(
    state: &crate::state::AppState,
    account_id: &str,
) -> AccountRiskSnapshot {
    let aid = account_id.trim();
    let from_cache = {
        let guard = state.propr_cache.lock();
        extract_account_risk_from_cache(guard.as_ref(), aid)
    };
    if from_cache.daily_loss_used_pct.is_some()
        || from_cache.open_risk_pct.is_some()
        || from_cache.open_margin_pct.is_some()
        || from_cache.equity.is_some()
    {
        state
            .propr_risk_cache
            .lock()
            .insert(aid.to_string(), from_cache);
        return from_cache;
    }
    state
        .propr_risk_cache
        .lock()
        .get(aid)
        .copied()
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::path::Path;

    fn test_db() -> MainDb {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        MainDb::open_in_memory(&drizzle_dir).expect("open in-memory main db")
    }

    fn healthy_input() -> SafetyCheckInput {
        SafetyCheckInput {
            reduce_only: false,
            close_position: false,
            quote_status: FeedStatus::Live,
            quote_age_ms: Some(250),
            reference_price: Some(2650.0),
            requested_price: Some(2651.0),
            spread_bps: Some(10.0),
            open_risk_pct: Some(1.0),
            daily_loss_used_pct: Some(0.5),
            order_risk_pct: Some(0.5),
        }
    }

    #[test]
    fn sha256_matches_nist_vectors() {
        assert_eq!(
            sha256_hex(b""),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
        assert_eq!(
            sha256_hex(b"abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn kill_switch_blocks_open_orders_but_allows_reduce_only() {
        let cfg = SafetyConfig {
            kill_switch: true,
            ..SafetyConfig::default()
        };

        let open_verdict = evaluate_pre_trade_safety(&cfg, &healthy_input());
        assert!(matches!(
            open_verdict,
            SafetyVerdict::Block {
                code: "KILL_SWITCH_ACTIVE",
                status: 423,
                ..
            }
        ));

        let mut reduce_in = healthy_input();
        reduce_in.reduce_only = true;
        reduce_in.quote_status = FeedStatus::Disconnected;
        reduce_in.quote_age_ms = None;
        reduce_in.spread_bps = Some(f64::NAN);
        assert_eq!(evaluate_pre_trade_safety(&cfg, &reduce_in), SafetyVerdict::Allow);

        let mut close_in = healthy_input();
        close_in.close_position = true;
        close_in.reduce_only = true;
        close_in.daily_loss_used_pct = Some(99.0);
        assert_eq!(evaluate_pre_trade_safety(&cfg, &close_in), SafetyVerdict::Allow);

        // close_position=true with reduce_only=false MUST NOT bypass kill switch or opening-only rails
        let mut spoof_close = healthy_input();
        spoof_close.close_position = true;
        spoof_close.reduce_only = false;
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &spoof_close),
            SafetyVerdict::Block {
                code: "KILL_SWITCH_ACTIVE",
                status: 423,
                ..
            }
        ));

        let open_cfg = SafetyConfig::default();
        spoof_close.quote_status = FeedStatus::Disconnected;
        spoof_close.quote_age_ms = None;
        assert!(matches!(
            evaluate_pre_trade_safety(&open_cfg, &spoof_close),
            SafetyVerdict::Block {
                code: "STALE_QUOTE",
                ..
            }
        ));

        // Env override forces kill_switch=true even when KV has killSwitch=false
        let db = test_db();
        save_safety_config(&db, &SafetyConfig::default()).unwrap();
        let (eff, env_override) = load_safety_config_with_env(&db, true);
        assert!(eff.kill_switch);
        assert!(env_override);
    }

    #[test]
    fn stale_quote_and_price_deviation_block_opening_orders() {
        let cfg = SafetyConfig::default();

        // Stale age > max_quote_age_ms
        let mut stale = healthy_input();
        stale.quote_age_ms = Some(cfg.max_quote_age_ms + 1);
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &stale),
            SafetyVerdict::Block {
                code: "STALE_QUOTE",
                ..
            }
        ));

        // Disconnected / missing age / negative age / MarketClosed / Replay all fail closed
        for (status, age) in [
            (FeedStatus::Disconnected, Some(100)),
            (FeedStatus::Stale, Some(100)),
            (FeedStatus::MarketClosed, Some(100)),
            (FeedStatus::Replay, Some(100)),
            (FeedStatus::Live, None),
            (FeedStatus::Live, Some(-5)),
        ] {
            let mut input = healthy_input();
            input.quote_status = status;
            input.quote_age_ms = age;
            assert!(
                matches!(
                    evaluate_pre_trade_safety(&cfg, &input),
                    SafetyVerdict::Block {
                        code: "STALE_QUOTE",
                        ..
                    }
                ),
                "expected STALE_QUOTE for {status:?} age={age:?}"
            );
        }

        // Price deviation > max_deviation_bps (150 bps = 1.5%)
        let mut dev = healthy_input();
        dev.reference_price = Some(2650.0);
        dev.requested_price = Some(2650.0 * 1.02); // 200 bps
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &dev),
            SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                ..
            }
        ));

        // Missing reference price with requested_price, or NaN / negative prices, fail closed
        let mut missing_ref = healthy_input();
        missing_ref.reference_price = None;
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &missing_ref),
            SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                ..
            }
        ));

        let mut nan_px = healthy_input();
        nan_px.requested_price = Some(f64::NAN);
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &nan_px),
            SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                ..
            }
        ));

        let mut neg_ref = healthy_input();
        neg_ref.reference_price = Some(-10.0);
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &neg_ref),
            SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                ..
            }
        ));
    }

    #[test]
    fn abnormal_spread_breaker_blocks_opening_orders() {
        let cfg = SafetyConfig {
            max_spread_bps: 50.0,
            ..SafetyConfig::default()
        };

        let mut wide = healthy_input();
        wide.spread_bps = Some(55.0);
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &wide),
            SafetyVerdict::Block {
                code: "ABNORMAL_SPREAD",
                ..
            }
        ));

        for bad in [f64::NAN, f64::INFINITY, -1.0] {
            let mut input = healthy_input();
            input.spread_bps = Some(bad);
            assert!(matches!(
                evaluate_pre_trade_safety(&cfg, &input),
                SafetyVerdict::Block {
                    code: "ABNORMAL_SPREAD",
                    ..
                }
            ));
        }

        let mut ok = healthy_input();
        ok.spread_bps = Some(50.0);
        assert_eq!(evaluate_pre_trade_safety(&cfg, &ok), SafetyVerdict::Allow);
    }

    #[test]
    fn daily_loss_and_open_risk_caps_block_opening_orders() {
        let cfg = SafetyConfig {
            max_daily_loss_pct: 3.0,
            max_open_risk_pct: 4.0,
            ..SafetyConfig::default()
        };

        // Daily loss at/above cap
        let mut dl = healthy_input();
        dl.daily_loss_used_pct = Some(3.0);
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &dl),
            SafetyVerdict::Block {
                code: "DAILY_LOSS_CAP",
                ..
            }
        ));

        // NaN / negative daily loss fails closed
        let mut dl_nan = healthy_input();
        dl_nan.daily_loss_used_pct = Some(f64::NAN);
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &dl_nan),
            SafetyVerdict::Block {
                code: "DAILY_LOSS_CAP",
                ..
            }
        ));

        // Projected open risk exceeds cap
        let mut risk = healthy_input();
        risk.open_risk_pct = Some(3.5);
        risk.order_risk_pct = Some(1.0);
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &risk),
            SafetyVerdict::Block {
                code: "OPEN_RISK_CAP",
                ..
            }
        ));

        // Invalid config thresholds (NaN, <= 0) fail closed
        for bad_cfg in [
            SafetyConfig { max_quote_age_ms: 0, ..SafetyConfig::default() },
            SafetyConfig { max_deviation_bps: f64::NAN, ..SafetyConfig::default() },
            SafetyConfig { max_spread_bps: -5.0, ..SafetyConfig::default() },
            SafetyConfig { max_open_risk_pct: 0.0, ..SafetyConfig::default() },
            SafetyConfig { max_daily_loss_pct: 101.0, ..SafetyConfig::default() },
        ] {
            assert!(validate_safety_config(&bad_cfg).is_err());
            assert!(matches!(
                evaluate_pre_trade_safety(&bad_cfg, &healthy_input()),
                SafetyVerdict::Block {
                    code: "SAFETY_CONFIG_INVALID",
                    status: 503,
                    ..
                }
            ));
        }
    }

    #[test]
    fn idempotency_replays_identical_payload_and_conflicts_on_mismatch() {
        let db = test_db();
        let now = 1_798_000_000_000i64;
        let h1 = canonical_order_request_hash(
            "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0), None, false, false, None, None, &[],
        );
        let h1_same = canonical_order_request_hash(
            " acc-1 ", "xauusd", "LIMIT", "BUY", 0.1, Some(2650.0), Some(""), false, false, Some(" "), None, &[],
        );
        let h2 = canonical_order_request_hash(
            "acc-1", "XAUUSD", "limit", "buy", 0.2, Some(2650.0), None, false, false, None, None, &[],
        );
        assert_eq!(h1, h1_same);
        assert_ne!(h1, h2);

        assert_eq!(lookup_idempotency_key(&db, "idem-1", &h1, now).unwrap(), IdempotencyLookup::Miss);

        let resp_body = json!({ "ok": true, "orderGroupId": "grp-1", "fillStatus": "open" });
        store_idempotency_key(&db, "idem-1", &h1, 200, &resp_body, now, IDEMPOTENCY_TTL_MS).unwrap();

        assert_eq!(
            lookup_idempotency_key(&db, "idem-1", &h1_same, now + 1000).unwrap(),
            IdempotencyLookup::Replay {
                status_code: 200,
                response_json: resp_body.clone(),
            }
        );

        assert!(matches!(
            lookup_idempotency_key(&db, "idem-1", &h2, now + 1000).unwrap(),
            IdempotencyLookup::Conflict { .. }
        ));

        // Expired key becomes Miss
        assert_eq!(
            lookup_idempotency_key(&db, "idem-1", &h2, now + IDEMPOTENCY_TTL_MS + 1).unwrap(),
            IdempotencyLookup::Miss
        );
    }

    #[test]
    fn fill_reconciliation_detects_partial_fill() {
        let partial = json!({
            "data": [
                { "orderId": "o1", "status": "partially_filled", "filledQuantity": "0.04", "avgFillPrice": "2650.5" },
                { "orderId": "o2", "status": "filled", "filledQuantity": "0.02", "avgFillPrice": "2651.5" }
            ]
        });
        let r = reconcile_order_fill(0.10, &partial);
        assert_eq!(r.fill_status, "partially_filled");
        assert!((r.filled_qty - 0.06).abs() < 1e-9);
        assert!((r.remaining_qty - 0.04).abs() < 1e-9);
        let expected_avg = (0.04 * 2650.5 + 0.02 * 2651.5) / 0.06;
        assert!((r.filled_price.unwrap() - expected_avg).abs() < 1e-9);
        assert!(r.discrepancy.as_deref().unwrap_or("").contains("Partial"));

        let full = json!({ "data": [{ "status": "filled", "filledQty": 0.1, "filledPrice": 2650.25 }] });
        let rf = reconcile_order_fill(0.1, &full);
        assert_eq!(rf.fill_status, "filled");
        assert_eq!(rf.remaining_qty, 0.0);
        assert_eq!(rf.filled_price, Some(2650.25));
        assert!(rf.discrepancy.is_none());

        let rej = json!({ "data": [{ "status": "rejected", "filledQuantity": "0" }] });
        assert_eq!(reconcile_order_fill(0.1, &rej).fill_status, "rejected");

        let open = json!({ "data": [{ "status": "open", "filledQuantity": "0" }] });
        assert_eq!(reconcile_order_fill(0.1, &open).fill_status, "open");
    }

    #[test]
    fn audit_log_is_append_only() {
        let db = test_db();
        let entry1 = AuditLogEntry {
            idempotency_key: Some("idem-audit-1"),
            venue: "propr",
            account_id: "acc-1",
            symbol: "XAUUSD",
            side: "buy",
            order_kind: "limit",
            quantity: 0.05,
            requested_price: Some(2650.0),
            filled_price: None,
            filled_qty: Some(0.0),
            status: "blocked",
            rail_blocked_reason: Some("KILL_SWITCH_ACTIVE: active"),
            response_json: None,
            created_at_ms: 1_798_000_000_001,
        };
        let id1 = append_audit_log(&db, &entry1).unwrap();
        assert!(id1.starts_with("aud_"));

        let rows = list_recent_audit_logs(&db, 50).unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0]["id"], id1);
        assert_eq!(rows[0]["status"], "blocked");

        // Direct SQL UPDATE and DELETE must be aborted by triggers
        let upd_err = db.with_conn(|conn| {
            conn.execute(
                "UPDATE execution_audit_log SET status = 'tampered' WHERE id = ?1",
                rusqlite::params![id1],
            )
            .map_err(|e| e.to_string())
        });
        assert!(upd_err.is_err(), "UPDATE on execution_audit_log must fail");

        let del_err = db.with_conn(|conn| {
            conn.execute(
                "DELETE FROM execution_audit_log WHERE id = ?1",
                rusqlite::params![id1],
            )
            .map_err(|e| e.to_string())
        });
        assert!(del_err.is_err(), "DELETE on execution_audit_log must fail");

        // Ensure trading_signals stays 57 cols and gate_equity_snapshots stays 13 cols
        let ts_cols: i64 = db
            .with_conn(|conn| {
                conn.query_row("SELECT COUNT(*) FROM pragma_table_info('trading_signals')", [], |r| r.get(0))
                    .map_err(|e| e.to_string())
            })
            .unwrap();
        let gate_cols: i64 = db
            .with_conn(|conn| {
                conn.query_row("SELECT COUNT(*) FROM pragma_table_info('gate_equity_snapshots')", [], |r| r.get(0))
                    .map_err(|e| e.to_string())
            })
            .unwrap();
        let audit_cols: i64 = db
            .with_conn(|conn| {
                conn.query_row("SELECT COUNT(*) FROM pragma_table_info('execution_audit_log')", [], |r| r.get(0))
                    .map_err(|e| e.to_string())
            })
            .unwrap();
        let idem_cols: i64 = db
            .with_conn(|conn| {
                conn.query_row("SELECT COUNT(*) FROM pragma_table_info('execution_idempotency_keys')", [], |r| r.get(0))
                    .map_err(|e| e.to_string())
            })
            .unwrap();
        assert_eq!(ts_cols, 57);
        assert_eq!(gate_cols, 13);
        assert_eq!(audit_cols, 15);
        assert_eq!(idem_cols, 6);
    }

    #[test]
    fn corrupt_kv_safety_config_fails_closed() {
        let db = test_db();
        db.kv_set(SAFETY_CONFIG_KV_KEY, "{not valid json", "2026-12-23T00:00:00Z").unwrap();
        let (cfg, _) = load_safety_config_with_env(&db, false);
        assert!(cfg.kill_switch, "corrupt safety config must fail closed with kill_switch=true");
    }

    #[test]
    fn idempotency_reservation_prevents_race_and_refuses_hash_overwrite() {
        let db = test_db();
        let now = 1_798_000_000_000i64;
        let h1 = canonical_order_request_hash(
            "acc-1", "XAUUSD", "market", "buy", 0.1, None, None, false, false, None, None, &[],
        );
        let h2 = canonical_order_request_hash(
            "acc-1", "XAUUSD", "market", "buy", 0.2, None, None, false, false, None, None, &[],
        );

        assert_eq!(
            reserve_idempotency_key(&db, "res-1", &h1, now, IDEMPOTENCY_TTL_MS).unwrap(),
            IdempotencyReservation::Reserved
        );
        // Second identical request while first is in-flight sees InProgress
        assert_eq!(
            reserve_idempotency_key(&db, "res-1", &h1, now + 10, IDEMPOTENCY_TTL_MS).unwrap(),
            IdempotencyReservation::InProgress
        );
        // Mismatched hash sees Conflict
        assert!(matches!(
            reserve_idempotency_key(&db, "res-1", &h2, now + 10, IDEMPOTENCY_TTL_MS).unwrap(),
            IdempotencyReservation::Conflict { .. }
        ));
        // store_idempotency_key refuses to overwrite with mismatched hash
        let fake_resp = json!({ "ok": true });
        assert!(
            store_idempotency_key(&db, "res-1", &h2, 200, &fake_resp, now + 20, IDEMPOTENCY_TTL_MS)
                .is_err(),
            "store_idempotency_key must refuse to overwrite mismatched request_hash"
        );
        // Matching hash transitions reservation to Replay
        store_idempotency_key(&db, "res-1", &h1, 200, &fake_resp, now + 20, IDEMPOTENCY_TTL_MS).unwrap();
        assert_eq!(
            reserve_idempotency_key(&db, "res-1", &h1, now + 30, IDEMPOTENCY_TTL_MS).unwrap(),
            IdempotencyReservation::Replay {
                status_code: 200,
                response_json: fake_resp.clone(),
            }
        );
        // release_idempotency_key does not delete finalized replay rows
        release_idempotency_key(&db, "res-1", &h1).unwrap();
        assert_eq!(
            reserve_idempotency_key(&db, "res-1", &h1, now + 40, IDEMPOTENCY_TTL_MS).unwrap(),
            IdempotencyReservation::Replay {
                status_code: 200,
                response_json: fake_resp,
            }
        );
        // Release works on in-flight reservation
        assert_eq!(
            reserve_idempotency_key(&db, "res-2", &h1, now, IDEMPOTENCY_TTL_MS).unwrap(),
            IdempotencyReservation::Reserved
        );
        release_idempotency_key(&db, "res-2", &h1).unwrap();
        assert_eq!(
            reserve_idempotency_key(&db, "res-2", &h1, now + 1, IDEMPOTENCY_TTL_MS).unwrap(),
            IdempotencyReservation::Reserved
        );
    }

    #[test]
    fn account_risk_snapshot_survives_propr_cache_invalidation() {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let tmp = std::env::temp_dir();
        let state = crate::state::AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            crate::db::candle_db::CandleDb::open_in_memory().unwrap(),
            tmp.clone(),
            tmp.clone(),
            tmp,
        );
        *state.propr_cache.lock() = Some(json!({
            "selectedAccountId": "acc-risk-1",
            "derivedRisk": { "dailyLossUsedPct": 2.4, "equity": 10000.0 },
            "derivedPositions": [{
                "asset": "xyz:GOLD",
                "positionSide": "long",
                "quantity": 10.0,
                "entryPrice": 2650.0,
                "marginUsed": 350.0
            }],
            "openOrders": [{
                "asset": "xyz:GOLD",
                "side": "sell",
                "orderKind": "stop_market",
                "reduceOnly": true,
                "quantity": 10.0, "triggerPrice": 2630.0
            }]
        }));

        let first = resolve_account_risk_for_order(&state, "acc-risk-1");
        assert_eq!(first.daily_loss_used_pct, Some(2.4));
        // SL risk: |2650 - 2630| * 10 / 10000 * 100 = 2.0%; margin utilization: 350 / 10000 * 100 = 3.5%
        assert!((first.open_risk_pct.unwrap() - 2.0).abs() < 1e-9);
        assert!((first.open_margin_pct.unwrap() - 3.5).abs() < 1e-9);
        assert_eq!(first.equity, Some(10000.0));

        // Simulate post-fill cache clear
        *state.propr_cache.lock() = None;
        let after_clear = resolve_account_risk_for_order(&state, "acc-risk-1");
        assert_eq!(after_clear.daily_loss_used_pct, Some(2.4));
        assert!((after_clear.open_risk_pct.unwrap() - 2.0).abs() < 1e-9);
        assert!((after_clear.open_margin_pct.unwrap() - 3.5).abs() < 1e-9);
        assert_eq!(after_clear.equity, Some(10000.0));

        // Open position without SL must NOT fall back to marginUsed for open_risk_pct.
        *state.propr_cache.lock() = Some(json!({
            "selectedAccountId": "acc-no-sl",
            "derivedRisk": { "dailyLossUsedPct": 0.5, "equity": 10000.0 },
            "derivedPositions": [{
                "asset": "xyz:GOLD",
                "positionSide": "long",
                "quantity": 1.0,
                "entryPrice": 2650.0,
                "marginUsed": 500.0
            }],
            "openOrders": []
        }));
        let no_sl = resolve_account_risk_for_order(&state, "acc-no-sl");
        assert_eq!(no_sl.open_risk_pct, None);
        assert!((no_sl.open_margin_pct.unwrap() - 5.0).abs() < 1e-9);

        // Different account does not inherit another account's risk
        assert_eq!(
            resolve_account_risk_for_order(&state, "other-acc"),
            AccountRiskSnapshot::default()
        );
    }

    #[test]
    fn order_builder_rejects_close_position_without_reduce_only() {
        let res = crate::propr::order_builder::build_propr_order_batch(
            "acc-1",
            "XAUUSD",
            "market",
            "sell",
            0.05,
            None,
            Some(2650.0),
            None,
            false,
            true,
            Some("long"),
            None,
            &[],
        );
        assert!(res.is_err());
        assert!(res.unwrap_err().contains("reduceOnly"));
    }

    #[test]
    fn canonical_hash_covers_conditional_legs_tif_position_side_and_id() {
        let tp = ProprConditionalLegInput {
            kind: "tp".to_string(),
            trigger_price: 2700.0,
            limit_price: None,
            quantity: 0.1,
        };
        let sl = ProprConditionalLegInput {
            kind: "sl".to_string(),
            trigger_price: 2620.0,
            limit_price: Some(2619.0),
            quantity: 0.1,
        };
        let sl_moved = ProprConditionalLegInput {
            trigger_price: 2610.0,
            ..sl.clone()
        };
        let base = canonical_order_request_hash(
            "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
            Some("gtc"), false, false, Some("long"), Some("pos-1"), &[tp.clone(), sl.clone()],
        );
        let reordered = canonical_order_request_hash(
            "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
            Some("GTC"), false, false, Some("LONG"), Some("pos-1"), &[sl.clone(), tp.clone()],
        );
        assert_eq!(base, reordered);

        let moved_sl = canonical_order_request_hash(
            "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
            Some("gtc"), false, false, Some("long"), Some("pos-1"), &[tp.clone(), sl_moved],
        );
        let dropped_legs = canonical_order_request_hash(
            "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
            Some("gtc"), false, false, Some("long"), Some("pos-1"), &[],
        );
        let diff_tif = canonical_order_request_hash(
            "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
            Some("ioc"), false, false, Some("long"), Some("pos-1"), &[tp.clone(), sl.clone()],
        );
        let diff_pos_side = canonical_order_request_hash(
            "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
            Some("gtc"), false, false, Some("short"), Some("pos-1"), &[tp.clone(), sl.clone()],
        );
        let diff_pos_id = canonical_order_request_hash(
            "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
            Some("gtc"), false, false, Some("long"), Some("pos-2"), &[tp, sl],
        );
        for variant in [moved_sl, dropped_legs, diff_tif, diff_pos_side, diff_pos_id] {
            assert_ne!(base, variant);
        }
    }

    #[test]
    fn stop_coverage_counts_remaining_quantity_and_separates_positions() {
        let pos = json!({"asset":"xyz:GOLD","positionSide":"long","positionId":"p"});
        let mut orders = vec![
            json!({"asset":"xyz:GOLD","orderType":"stop_market","reduceOnly":true,"side":"sell",
                "positionId":"p","quantity":"7","filledQuantity":"2","triggerPrice":2640.0}),
            json!({"asset":"xyz:GOLD","orderType":"stop_market","reduceOnly":true,"side":"sell",
                "positionId":"other","quantity":"5","triggerPrice":2630.0}),
        ];
        assert_eq!(resolve_position_stop_loss(&pos, &orders, 10.0, true), None);
        orders[1]["positionId"] = json!("p");
        assert_eq!(
            resolve_position_stop_loss(&pos, &orders, 10.0, true),
            Some(2630.0)
        );
        let leg = |price, quantity| ProprConditionalLegInput {
            kind: "sl".into(),
            trigger_price: price,
            limit_price: None,
            quantity,
        };
        assert_eq!(
            order_stop_price(10.0, "buy", Some(2650.0), &[leg(2640.0, 1.0)]),
            None
        );
        assert_eq!(
            order_stop_price(
                10.0,
                "sell",
                Some(2650.0),
                &[leg(2660.0, 4.0), leg(2670.0, 6.0)]
            ),
            Some(2670.0)
        );
    }

    #[test]
    fn test_compute_order_risk_pct_uses_sl_distance_over_equity() {
        let pct = compute_order_risk_pct(1.0, Some(100.0), Some(95.0), Some(1000.0));
        assert_eq!(pct, Some(0.5));
        // Short order SL above entry also computes positive risk distance
        let short_pct = compute_order_risk_pct(2.0, Some(100.0), Some(102.5), Some(1000.0));
        assert_eq!(short_pct, Some(0.5));
    }

    #[test]
    fn test_compute_order_risk_pct_guards_zero_equity_and_non_finite() {
        for (qty, entry, sl, eq) in [
            (1.0, Some(100.0), Some(95.0), Some(0.0)),
            (1.0, Some(100.0), Some(95.0), Some(-500.0)),
            (1.0, Some(100.0), Some(95.0), Some(f64::NAN)),
            (1.0, Some(100.0), Some(95.0), Some(f64::INFINITY)),
            (1.0, Some(100.0), Some(95.0), None),
            (0.0, Some(100.0), Some(95.0), Some(1000.0)),
            (-1.0, Some(100.0), Some(95.0), Some(1000.0)),
            (f64::NAN, Some(100.0), Some(95.0), Some(1000.0)),
            (1.0, None, Some(95.0), Some(1000.0)),
            (1.0, Some(f64::NAN), Some(95.0), Some(1000.0)),
            (1.0, Some(100.0), None, Some(1000.0)),
            (1.0, Some(100.0), Some(0.0), Some(1000.0)),
            (1.0, Some(100.0), Some(f64::INFINITY), Some(1000.0)),
        ] {
            assert_eq!(
                compute_order_risk_pct(qty, entry, sl, eq),
                None,
                "expected None for qty={qty:?} entry={entry:?} sl={sl:?} eq={eq:?}"
            );
        }
    }

    #[test]
    fn test_abnormal_spread_blocks_when_wired() {
        let cfg = SafetyConfig {
            max_spread_bps: 80.0,
            ..SafetyConfig::default()
        };
        let mut input = healthy_input();
        input.spread_bps = Some(120.0);
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &input),
            SafetyVerdict::Block {
                code: "ABNORMAL_SPREAD",
                status: 422,
                ..
            }
        ));
    }

    #[test]
    fn test_missing_safety_inputs_block_opening_orders_but_allow_reduce_only() {
        let cfg = SafetyConfig::default();
        let make = |spread_bps, open_risk_pct, order_risk_pct, daily_loss_used_pct, reduce_only| {
            SafetyCheckInput {
                reduce_only,
                close_position: false,
                quote_status: FeedStatus::Live,
                quote_age_ms: Some(1),
                reference_price: Some(2650.0),
                requested_price: Some(2650.0),
                spread_bps,
                open_risk_pct,
                order_risk_pct,
                daily_loss_used_pct,
            }
        };
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &make(None, Some(0.5), Some(0.5), Some(0.2), false)),
            SafetyVerdict::Block { code: "ABNORMAL_SPREAD", status: 503, .. }
        ));
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &make(Some(5.0), Some(0.5), Some(0.5), None, false)),
            SafetyVerdict::Block { code: "DAILY_LOSS_CAP", status: 403, .. }
        ));
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &make(Some(5.0), None, Some(0.5), Some(0.2), false)),
            SafetyVerdict::Block { code: "OPEN_RISK_CAP", status: 403, .. }
        ));
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &make(Some(5.0), Some(0.5), None, Some(0.2), false)),
            SafetyVerdict::Block { code: "OPEN_RISK_CAP", status: 403, .. }
        ));
        assert_eq!(
            evaluate_pre_trade_safety(&cfg, &make(None, None, None, None, true)),
            SafetyVerdict::Allow
        );
    }
}
