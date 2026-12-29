use super::*;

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

pub(super) fn resolve_position_stop_loss(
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
