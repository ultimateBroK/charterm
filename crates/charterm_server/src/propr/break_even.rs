//! Durable, opt-in funding protection. Only manage full-size stop-market orders.
use super::{
    account::to_f64, load_propr_credentials, order_builder::build_propr_position_tp_sl_batch,
    propr_request, symbol_map::resolve_propr_asset, ProprCredentials,
};
use crate::{http::guard::encode_uri_component, state::AppState};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{collections::HashMap, sync::Arc, time::Duration};

const PREFIX: &str = "propr-be-v1/";

#[derive(Debug, Deserialize, Serialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Basis {
    pub funding: f64,
    pub entry: f64,
    pub rate: f64,
    #[serde(default)]
    pub watch_only: bool,
}

#[derive(Deserialize, Serialize, PartialEq)]
pub struct Watch {
    pub account: String,
    pub position: String,
    pub asset: String,
    pub side: String,
    pub basis: Basis,
    pub stop: f64,
}

fn key(env: &str, account: &str, position: &str) -> String {
    format!(
        "{PREFIX}{env}/{}/{}",
        encode_uri_component(account),
        encode_uri_component(position)
    )
}

impl Watch {
    pub fn save(&self, state: &AppState, env: &str) -> Result<(), String> {
        state.main_db.kv_set(
            &key(env, &self.account, &self.position),
            &serde_json::to_string(self).map_err(|e| e.to_string())?,
            &chrono::Utc::now().to_rfc3339(),
        )
    }
}

pub fn tracked(state: &AppState, env: &str, account: &str, position: &str) -> bool {
    matches!(
        state.main_db.kv_get(&key(env, account, position)),
        Ok(Some(_))
    )
}

pub fn forget(state: &AppState, env: &str, account: &str, position: &str) -> Result<(), String> {
    state.main_db.kv_remove(&key(env, account, position))
}

pub fn active_stop(order: &Value, position: &str, asset: &str) -> bool {
    order["reduceOnly"] == true
        && matches!(
            order["status"].as_str(),
            Some("pending" | "open" | "partially_filled")
        )
        && matches!(order["type"].as_str(), Some("stop_market" | "stop_limit"))
        && match order["positionId"].as_str() {
            Some(id) if !id.is_empty() => id == position,
            _ => order["asset"]
                .as_str()
                .is_some_and(|a| a.eq_ignore_ascii_case(asset)),
        }
}

// Same signed funding, exit notional and outward tick rounding as proprBreakEvenPrice.
pub(crate) fn target(
    long: bool,
    entry: f64,
    qty: f64,
    fees: f64,
    funding: f64,
    rate: f64,
    decimals: usize,
) -> Option<f64> {
    if ![entry, qty, fees, funding, rate]
        .iter()
        .all(|v| v.is_finite())
        || entry <= 0.0
        || qty <= 0.0
        || !(0.0..1.0).contains(&rate)
        || decimals > 12
    {
        return None;
    }
    let dir = if long { 1.0 } else { -1.0 };
    let scale = 10_f64.powi(decimals as i32);
    let ticks = (entry + dir * (fees.abs() - funding) / qty) / (1.0 - dir * rate) * scale;
    let rounded = if (ticks - ticks.round()).abs() <= 4.0 * f64::EPSILON * ticks.abs() {
        ticks.round()
    } else if long {
        ticks.ceil()
    } else {
        ticks.floor()
    };
    (rounded > 0.0 && rounded < 9_007_199_254_740_992.0).then_some(rounded / scale)
}

async fn refresh(
    state: &AppState,
    creds: &ProprCredentials,
    watches: Vec<Watch>,
) -> Result<(), String> {
    let base = format!("/accounts/{}", encode_uri_component(&watches[0].account));
    let positions = propr_request(
        state,
        "GET",
        &format!("{base}/positions?limit=100"),
        creds,
        None,
    )
    .await
    .map_err(|_| "position lookup failed")?;
    let rows = positions["data"].as_array().ok_or("missing positions")?;
    for mut watch in watches {
        // Polling the account must not block interactive stop edits. Re-check
        // the durable record after taking the write lock in case the UI changed it.
        let _lock = state.propr_stop_lock.lock().await;
        let stored = state
            .main_db
            .kv_get(&key(&creds.env, &watch.account, &watch.position))?;
        if stored
            .as_deref()
            .and_then(|raw| serde_json::from_str::<Watch>(raw).ok())
            .as_ref()
            != Some(&watch)
        {
            continue;
        }
        let pos = rows.iter().find(|p| p["positionId"] == watch.position);
        if pos.is_none() && rows.len() >= 100 {
            continue;
        }
        let Some(p) = pos.filter(|p| {
            p["status"] == "open"
                && p["asset"] == watch.asset
                && p["positionSide"] == watch.side
                && p["accountId"] == watch.account
        }) else {
            forget(state, &creds.env, &watch.account, &watch.position)?;
            continue;
        };
        let funding = to_f64(&p["cumulativeFunding"], f64::NAN);
        if !funding.is_finite() || funding == watch.basis.funding {
            continue;
        }
        let qty = to_f64(&p["quantity"], f64::NAN).abs();
        let entry = to_f64(&p["entryPrice"], f64::NAN);
        if entry != watch.basis.entry || !(qty > 0.0) {
            continue;
        }
        let orders = propr_request(
            state,
            "GET",
            &format!("{base}/orders?limit=100"),
            creds,
            None,
        )
        .await
        .map_err(|_| "stop lookup failed")?;
        let all = orders["data"].as_array().ok_or("missing orders")?;
        let stops: Vec<_> = all
            .iter()
            .filter(|o| active_stop(o, &watch.position, &watch.asset))
            .collect();
        if stops.is_empty() && all.len() < 100 {
            forget(state, &creds.env, &watch.account, &watch.position)?;
            continue;
        }
        let [old] = stops.as_slice() else { continue };
        let Some(id) = old["orderId"].as_str().filter(|id| !id.is_empty()) else {
            continue;
        };
        let old_px = to_f64(&old["triggerPrice"], f64::NAN);
        let long = watch.side == "long";
        let dir = if long { 1.0 } else { -1.0 };
        if old["type"] != "stop_market"
            || old["positionId"] != watch.position
            || old["asset"] != watch.asset
            || old["side"] != if long { "sell" } else { "buy" }
            || old["status"] == "partially_filled"
            || !(old_px > 0.0)
            || to_f64(&old["quantity"], 0.0) != qty
        {
            continue;
        }
        if (old_px - watch.stop) * dir < 0.0 {
            // The trader explicitly loosened or replaced this stop.
            forget(state, &creds.env, &watch.account, &watch.position)?;
            continue;
        }
        let rate = to_f64(&old["tradingFeeRate"], watch.basis.rate);
        let Some(next) = target(
            long,
            entry,
            qty,
            to_f64(&p["cumulativeTradingFees"], f64::NAN),
            funding,
            rate,
            resolve_propr_asset(&watch.asset).price_decimals,
        ) else {
            continue;
        };
        watch.stop = old_px;
        if (next - old_px) * dir > 0.0 {
            let mark = to_f64(&p["markPrice"], 0.0);
            if mark <= 0.0 || (mark - next) * dir <= 0.0 {
                continue;
            }
            let batch = build_propr_position_tp_sl_batch(
                &watch.account,
                &watch.asset,
                &watch.side,
                qty,
                None,
                Some(next),
                None,
            )?;
            let payload = serde_json::to_value(batch).map_err(|e| e.to_string())?;
            // Never cancel first. On a timeout, rejected order or ambiguous result,
            // leave the current stop intact. Multiple stops block further writes.
            let placed = propr_request(
                state,
                "POST",
                &format!("{base}/orders"),
                creds,
                Some(&payload),
            )
            .await
            .map_err(|_| "new stop rejected, retaining previous stop")?;
            *state.propr_cache.lock() = None;
            // A successful HTTP response can precede order acceptance. Confirm
            // the new order and re-check the exact old ID before cancelling it.
            let intent = payload["orders"][0]["intentId"].as_str();
            let new_id = placed["data"][0]["orderId"].as_str();
            let verified = propr_request(
                state,
                "GET",
                &format!("{base}/orders?limit=100"),
                creds,
                None,
            )
            .await
            .map_err(|_| "stop verification failed, retaining previous stop")?;
            let live: Vec<_> = verified["data"]
                .as_array()
                .ok_or("missing orders")?
                .iter()
                .filter(|o| active_stop(o, &watch.position, &watch.asset))
                .collect();
            if !live.iter().any(|new| {
                let oid = new["orderId"].as_str();
                oid.is_some_and(|n| !n.is_empty() && n != id)
                    && (oid == new_id || (intent.is_some() && new["intentId"].as_str() == intent))
                    && new["type"] == "stop_market"
                    && new["positionId"] == watch.position
                    && new["asset"] == watch.asset
                    && new["side"] == old["side"]
                    && new["status"] != "partially_filled"
                    && to_f64(&new["triggerPrice"], 0.0) == next
                    && to_f64(&new["quantity"], 0.0) == qty
            }) {
                eprintln!("Propr BE: stop unverified, retaining previous stop");
                continue;
            }
            if let Some(current) = live.iter().find(|o| o["orderId"] == id) {
                if current["positionId"] != watch.position
                    || current["status"] == "partially_filled"
                    || to_f64(&current["triggerPrice"], 0.0) != old_px
                    || to_f64(&current["quantity"], 0.0) != qty
                {
                    continue;
                }
                propr_request(
                    state,
                    "POST",
                    &format!("{base}/orders/{}/cancel", encode_uri_component(id)),
                    creds,
                    None,
                )
                .await
                .map_err(|_| "new stop placed, previous stop cancellation failed")?;
                *state.propr_cache.lock() = None;
            }
            watch.stop = next;
        }
        watch.basis.funding = funding;
        watch.basis.rate = rate;
        watch.save(state, &creds.env)?;
    }
    Ok(())
}

pub async fn tick(state: &AppState) -> Result<(), String> {
    let entries = state.main_db.kv_list(PREFIX)?;
    if entries.is_empty() {
        return Ok(());
    }
    let (Some(creds), _) = load_propr_credentials(state) else {
        return Ok(());
    };
    let mut grouped = HashMap::<String, Vec<Watch>>::new();
    for (k, raw) in entries {
        let Ok(w) = serde_json::from_str::<Watch>(&raw) else {
            continue;
        };
        if k == key(&creds.env, &w.account, &w.position) {
            grouped.entry(w.account.clone()).or_default().push(w);
        }
    }
    for watches in grouped.into_values() {
        if let Err(e) = refresh(state, &creds, watches).await {
            eprintln!("Propr BE: {e}");
        }
    }
    Ok(())
}

pub fn start(state: Arc<AppState>) {
    let mut shutdown = state.subscribe_shutdown();
    tokio::spawn(async move {
        loop {
            tokio::select! {
                _ = shutdown.changed() => break,
                _ = tokio::time::sleep(Duration::from_secs(30)) => {
                    if let Err(e) = tick(&state).await { eprintln!("Propr BE: {e}"); }
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::target;

    #[test]
    fn net_stops_match_the_editor_and_round_towards_profit() {
        for (long, expected) in [(true, 3568.56), (false, 3563.24)] {
            assert_eq!(
                target(long, 3565.9, 2.0, 1.5, -0.25, 0.0005, 2),
                Some(expected)
            );
            let direction = if long { 1.0 } else { -1.0 };
            for funding in [-12.0, 0.0, 0.25, 8.0] {
                let price = target(long, 3565.9, 2.0, 1.5, funding, 0.0002, 2).unwrap();
                let net =
                    |px: f64| direction * 2.0 * (px - 3565.9) + funding - 1.5 - 2.0 * px * 0.0002;
                assert!(net(price) >= -1e-9 && net(price - direction * 0.01) < 0.0);
            }
        }
        assert!(target(true, 100.0, 2.0, f64::NAN, 0.0, 0.0005, 2).is_none());
    }
}
