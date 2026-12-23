use super::symbol_map::{resolve_propr_asset, ProprAssetPreset};
use serde::{Deserialize, Serialize};
use std::io::Read;
use std::sync::atomic::{AtomicU64, Ordering};

const CROCKFORD_BASE32: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";
static ULID_COUNTER: AtomicU64 = AtomicU64::new(0x9e37_79b9_7f4a_7c15);

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprConditionalLegInput {
    pub kind: String,
    pub trigger_price: f64,
    pub limit_price: Option<f64>,
    pub quantity: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprCreateOrderInput {
    pub account_id: String,
    pub intent_id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub order_group_id: Option<String>,
    pub exchange: String,
    pub product_type: String,
    #[serde(rename = "type")]
    pub order_type: String,
    pub side: String,
    pub position_side: String,
    pub time_in_force: String,
    pub asset: String,
    pub base: String,
    pub quote: String,
    pub quantity: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub price: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub trigger_price: Option<String>,
    pub reduce_only: bool,
    pub close_position: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprOrderBatchPayload {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub order_group_id: Option<String>,
    pub orders: Vec<ProprCreateOrderInput>,
}

fn fill_random_10_bytes() -> [u8; 10] {
    let mut bytes = [0u8; 10];
    if let Ok(mut f) = std::fs::File::open("/dev/urandom") {
        if f.read_exact(&mut bytes).is_ok() {
            return bytes;
        }
    }
    let nanos = chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0) as u64;
    let seq = ULID_COUNTER.fetch_add(1, Ordering::Relaxed);
    let mix1 = nanos.wrapping_mul(0x517c_c1b7_2722_0a95) ^ seq;
    let mix2 = seq.rotate_left(17).wrapping_mul(0x94d0_49bb_1331_11eb);
    bytes[..8].copy_from_slice(&mix1.to_be_bytes());
    bytes[8..].copy_from_slice(&mix2.to_be_bytes()[..2]);
    bytes
}

pub fn generate_ulid(now_ms: i64) -> String {
    let mut chars = [b'0'; 26];
    let mut t = now_ms.max(0) as u64;
    for slot in chars[..10].iter_mut().rev() {
        *slot = CROCKFORD_BASE32[(t % 32) as usize];
        t /= 32;
    }
    let rand = fill_random_10_bytes();
    let mut bit_buf: u16 = 0;
    let mut bits_left = 0_u8;
    let mut idx = 10_usize;
    for &b in &rand {
        bit_buf = (bit_buf << 8) | u16::from(b);
        bits_left += 8;
        while bits_left >= 5 && idx < 26 {
            bits_left -= 5;
            chars[idx] = CROCKFORD_BASE32[((bit_buf >> bits_left) & 31) as usize];
            idx += 1;
        }
    }
    String::from_utf8_lossy(&chars).into_owned()
}

pub fn format_propr_number(val: f64, max_decimals: usize) -> String {
    if !val.is_finite() {
        return "0".into();
    }
    let raw = format!("{:.*}", max_decimals, val);
    if !raw.contains('.') {
        return raw;
    }
    let trimmed = raw.trim_end_matches('0').trim_end_matches('.');
    if trimmed.is_empty() || trimmed == "-0" {
        "0".into()
    } else {
        trimmed.into()
    }
}

fn map_conditional_leg(
    account_id: &str,
    order_group_id: Option<&String>,
    preset: &ProprAssetPreset,
    exit_side: &str,
    position_side: &str,
    leg: &ProprConditionalLegInput,
) -> Result<ProprCreateOrderInput, String> {
    let has_limit = match leg.limit_price {
        Some(p) if !p.is_finite() || p <= 0.0 => {
            return Err("Conditional leg limitPrice must be positive.".into());
        }
        Some(_) => true,
        None => false,
    };
    let order_type = match (leg.kind.as_str(), has_limit) {
        ("tp", true) => "take_profit_limit",
        ("tp", false) => "take_profit_market",
        ("sl", true) => "stop_limit",
        ("sl", false) => "stop_market",
        (other, _) => return Err(format!("Unsupported conditional leg kind: {other}")),
    };
    let dec = (preset.price_decimals + 2).max(2);
    Ok(ProprCreateOrderInput {
        account_id: account_id.into(),
        intent_id: generate_ulid(chrono::Utc::now().timestamp_millis()),
        order_group_id: order_group_id.cloned(),
        exchange: "hyperliquid".into(),
        product_type: "perp".into(),
        order_type: order_type.into(),
        side: exit_side.into(),
        position_side: position_side.into(),
        time_in_force: "GTC".into(),
        asset: preset.asset.clone(),
        base: preset.base.clone(),
        quote: preset.quote.clone(),
        quantity: format_propr_number(leg.quantity, 6),
        price: leg.limit_price.filter(|p| p.is_finite() && *p > 0.0).map(|p| format_propr_number(p, dec)),
        trigger_price: Some(format_propr_number(leg.trigger_price, dec)),
        reduce_only: true,
        close_position: false,
    })
}

#[allow(clippy::too_many_arguments)]
pub fn build_propr_order_batch(
    account_id: &str,
    symbol: &str,
    order_kind: &str,
    side: &str,
    quantity: f64,
    limit_price: Option<f64>,
    mark_price: Option<f64>,
    time_in_force: Option<&str>,
    reduce_only: bool,
    close_position: bool,
    position_side_override: Option<&str>,
    position_id: Option<&str>,
    conditional_legs: &[ProprConditionalLegInput],
) -> Result<ProprOrderBatchPayload, String> {
    let acc = account_id.trim();
    if acc.is_empty() {
        return Err("Missing Propr accountId.".into());
    }
    if !quantity.is_finite() || quantity <= 0.0 {
        return Err("Order quantity must be greater than zero.".into());
    }
    let preset = resolve_propr_asset(symbol);
    let pos_side = match position_side_override {
        Some("long") => "long",
        Some("short") => "short",
        _ => {
            if reduce_only {
                if side == "sell" { "long" } else { "short" }
            } else if side == "buy" {
                "long"
            } else {
                "short"
            }
        }
    };

    let price_dec = (preset.price_decimals + 2).max(2);
    let mut entry_type = "market";
    let mut entry_price: Option<String> = None;
    let mut tif = time_in_force.unwrap_or("GTC");

    if order_kind == "limit" {
        let px = limit_price.filter(|v| v.is_finite() && *v > 0.0).ok_or("Limit price must be greater than zero.")?;
        entry_type = "limit";
        entry_price = Some(format_propr_number(px, price_dec));
    } else if order_kind == "chase" {
        let px = limit_price
            .or(mark_price)
            .filter(|v| v.is_finite() && *v > 0.0)
            .ok_or("Live mark price is required for Chase order.")?;
        entry_type = "limit";
        tif = "GTX";
        entry_price = Some(format_propr_number(px, price_dec));
    }

    for leg in conditional_legs {
        if leg.kind != "tp" && leg.kind != "sl" {
            return Err(format!("Unsupported conditional leg kind: {}", leg.kind));
        }
        if !leg.trigger_price.is_finite() || leg.trigger_price <= 0.0 {
            return Err("Conditional leg triggerPrice must be greater than zero.".into());
        }
        if !leg.quantity.is_finite() || leg.quantity <= 0.0 {
            return Err("Conditional leg quantity must be greater than zero.".into());
        }
    }
    if close_position && !reduce_only {
        return Err("closePosition requires reduceOnly=true.".into());
    }
    if reduce_only && !conditional_legs.is_empty() && position_id.map(str::trim).unwrap_or("").is_empty() {
        return Err("Cannot attach TP/SL legs to a Reduce Only order without a positionId.".into());
    }

    let now_ms = chrono::Utc::now().timestamp_millis();
    let order_group_id = (!conditional_legs.is_empty()).then(|| generate_ulid(now_ms));

    let entry = ProprCreateOrderInput {
        account_id: acc.into(),
        intent_id: generate_ulid(now_ms),
        order_group_id: order_group_id.clone(),
        exchange: "hyperliquid".into(),
        product_type: "perp".into(),
        order_type: entry_type.into(),
        side: side.into(),
        position_side: pos_side.into(),
        time_in_force: if entry_type == "market" { "IOC" } else { tif }.into(),
        asset: preset.asset.clone(),
        base: preset.base.clone(),
        quote: preset.quote.clone(),
        quantity: format_propr_number(quantity, 6),
        price: entry_price,
        trigger_price: None,
        reduce_only,
        close_position,
    };

    let exit_side = if side == "buy" { "sell" } else { "buy" };
    let mut orders = vec![entry];
    for leg in conditional_legs {
        orders.push(map_conditional_leg(
            acc,
            order_group_id.as_ref(),
            &preset,
            exit_side,
            pos_side,
            leg,
        )?);
    }
    Ok(ProprOrderBatchPayload { order_group_id, orders })
}

pub fn build_propr_position_tp_sl_batch(
    account_id: &str,
    symbol: &str,
    position_side: &str,
    quantity: f64,
    tp_price: Option<f64>,
    sl_price: Option<f64>,
    explicit_legs: Option<&[ProprConditionalLegInput]>,
) -> Result<ProprOrderBatchPayload, String> {
    let acc = account_id.trim();
    if acc.is_empty() {
        return Err("Missing Propr accountId.".into());
    }
    if !quantity.is_finite() || quantity <= 0.0 {
        return Err("Position quantity must be greater than zero.".into());
    }
    let preset = resolve_propr_asset(symbol);
    let exit_side = if position_side == "long" { "sell" } else { "buy" };
    let legs: Vec<ProprConditionalLegInput> = if let Some(arr) = explicit_legs {
        for l in arr {
            if l.kind != "tp" && l.kind != "sl" {
                return Err(format!("Unsupported conditional leg kind: {}", l.kind));
            }
            if !l.trigger_price.is_finite() || l.trigger_price <= 0.0 {
                return Err("Conditional leg triggerPrice must be greater than zero.".into());
            }
            if !l.quantity.is_finite() || l.quantity <= 0.0 {
                return Err("Conditional leg quantity must be greater than zero.".into());
            }
        }
        arr.to_vec()
    } else {
        let mut v = Vec::new();
        if let Some(tp) = tp_price {
            if !tp.is_finite() || tp <= 0.0 {
                return Err("tpPrice must be greater than zero.".into());
            }
            v.push(ProprConditionalLegInput { kind: "tp".into(), trigger_price: tp, limit_price: None, quantity });
        }
        if let Some(sl) = sl_price {
            if !sl.is_finite() || sl <= 0.0 {
                return Err("slPrice must be greater than zero.".into());
            }
            v.push(ProprConditionalLegInput { kind: "sl".into(), trigger_price: sl, limit_price: None, quantity });
        }
        v
    };
    let order_group_id = (legs.len() > 1).then(|| generate_ulid(chrono::Utc::now().timestamp_millis()));
    let mut orders = Vec::with_capacity(legs.len());
    for l in &legs {
        orders.push(map_conditional_leg(acc, order_group_id.as_ref(), &preset, exit_side, position_side, l)?);
    }
    Ok(ProprOrderBatchPayload { order_group_id, orders })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_ulid_and_propr_order_batch_rules() {
        let u1 = generate_ulid(1_700_000_000_000);
        let u2 = generate_ulid(1_700_000_001_000);
        assert_eq!(u1.len(), 26);
        assert!(u1.chars().all(|c| "0123456789ABCDEFGHJKMNPQRSTVWXYZ".contains(c)));
        assert!(u2[..10] > u1[..10]);

        let legs = vec![ProprConditionalLegInput {
            kind: "tp".into(),
            trigger_price: 2700.0,
            limit_price: None,
            quantity: 0.05,
        }];
        assert!(build_propr_order_batch(
            "acc1", "XAUUSD", "market", "sell", 0.05, None, None, None, true, false, None, None, &legs
        )
        .is_err());

        let batch = build_propr_order_batch(
            "acc1", "XAUUSD", "chase", "buy", 0.05, None, Some(2650.0), None, false, false, None, None, &legs
        )
        .unwrap();
        assert!(batch.order_group_id.is_some());
        assert_eq!(batch.orders.len(), 2);
        assert_eq!(batch.orders[0].time_in_force, "GTX");
        assert!(batch.orders[1].reduce_only);
        assert_eq!(batch.orders[1].side, "sell");
    }
}
