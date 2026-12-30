use super::config::{default_leverage_limits, ProprApiError, ProprCredentials};
use super::http::propr_request;
use crate::http::guard::encode_uri_component;
use crate::state::AppState;
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::sync::Arc;

const PROPR_MAINTENANCE_MARGIN_RATE: f64 = 0.005;

pub(crate) fn to_f64(val: &Value, fallback: f64) -> f64 {
    val.as_f64()
        .or_else(|| val.as_str().and_then(|s| s.trim().parse::<f64>().ok()))
        .filter(|x| x.is_finite())
        .unwrap_or(fallback)
}

fn resolve_propr_localized_text(val: &Value, fallback: &str) -> String {
    if let Some(s) = val.as_str() {
        let t = s.trim();
        if !t.is_empty() {
            return t.to_string();
        }
    }
    if let Some(obj) = val.as_object() {
        for pref in ["en", "vi"] {
            if let Some(s) = obj.get(pref).and_then(|v| v.as_str()) {
                let t = s.trim();
                if !t.is_empty() {
                    return t.to_string();
                }
            }
        }
        for v in obj.values() {
            if let Some(s) = v.as_str() {
                let t = s.trim();
                if !t.is_empty() {
                    return t.to_string();
                }
            }
        }
    }
    fallback.to_string()
}

fn map_issuance_to_summary(item: &Value) -> Option<Value> {
    let acc = &item["account"];
    let account_id = item["accountId"]
        .as_str()
        .or_else(|| acc["accountId"].as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())?
        .to_string();
    let raw_type = item["type"]
        .as_str()
        .or_else(|| acc["type"].as_str())
        .unwrap_or("b_book")
        .to_ascii_lowercase();
    let kind = if raw_type == "a_book" {
        "funded_a_book"
    } else {
        "funded_b_book"
    };
    let acc_bal = to_f64(&acc["balance"], f64::NAN);
    let init_bal = to_f64(
        &item["initialBalance"],
        to_f64(
            &item["startingBalance"],
            if acc_bal.is_finite() { acc_bal } else { 0.0 },
        ),
    );
    let balance = if acc_bal.is_finite() {
        acc_bal
    } else {
        init_bal
    };
    let dd_type = if item["drawdownType"]
        .as_str()
        .is_some_and(|s| s.eq_ignore_ascii_case("trailing"))
    {
        "trailing"
    } else {
        "static"
    };
    Some(json!({
        "accountId": account_id,
        "kind": kind,
        "status": resolve_propr_localized_text(&item["status"], "active"),
        "label": resolve_propr_localized_text(&acc["label"], if kind == "funded_a_book" { "Funded A-Book" } else { "Funded B-Book" }),
        "slug": kind,
        "phaseName": if kind == "funded_a_book" { "A-Book Funded" } else { "B-Book Funded" },
        "exchange": resolve_propr_localized_text(&acc["exchange"], "hyperliquid"),
        "currency": resolve_propr_localized_text(&acc["currency"], "USDC"),
        "initialBalance": init_bal,
        "phaseStartingBalance": to_f64(&item["startingBalance"], init_bal),
        "balance": balance,
        "highWaterMark": to_f64(&acc["highWaterMark"], init_bal.max(balance)),
        "crossPositionMargin": to_f64(&acc["crossPositionMargin"], 0.0),
        "crossOrderMargin": to_f64(&acc["crossOrderMargin"], 0.0),
        "isolatedPositionMargin": to_f64(&acc["isolatedPositionMargin"], 0.0),
        "isolatedOrderMargin": to_f64(&acc["isolatedOrderMargin"], 0.0),
        "drawdownType": dd_type,
        "maxDrawdownPercent": to_f64(&item["maxDrawdownPercent"], 6.0),
        "maxDailyLossPercent": to_f64(&item["maxDailyLossPercent"], 3.0),
        "profitTargetPercent": null,
        "profitSplitPercent": if !item["profitSplitPercent"].is_null() { to_f64(&item["profitSplitPercent"], 80.0) } else { 80.0 },
        "kycRequired": true,
        "startedAt": item.get("createdAt").or_else(|| acc.get("createdAt")).cloned().unwrap_or(Value::Null),
        "updatedAt": acc.get("updatedAt").or_else(|| item.get("updatedAt")).cloned().unwrap_or(Value::Null)
    }))
}

fn map_attempt_to_summary(item: &Value) -> Option<Value> {
    let acc = &item["account"];
    let account_id = item["accountId"]
        .as_str()
        .or_else(|| acc["accountId"].as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())?
        .to_string();

    let phases = item["phases"].as_array();
    let current_pid = item["currentPhaseId"].as_str();
    let active_phase = phases.and_then(|arr| {
        current_pid
            .and_then(|id| arr.iter().find(|p| p["attemptPhaseId"].as_str() == Some(id)))
            .or_else(|| arr.iter().find(|p| p["status"].as_str() == Some("active")))
            .or_else(|| arr.first())
    });
    let ch_phases = item["challenge"]["phases"].as_array();
    let active_pid = active_phase.and_then(|p| p["phaseId"].as_str());
    let active_order = active_phase.and_then(|p| p["order"].as_i64());
    let phase_cfg = ch_phases.and_then(|arr| {
        active_pid
            .and_then(|id| arr.iter().find(|p| p["phaseId"].as_str() == Some(id)))
            .or_else(|| active_order.and_then(|o| arr.iter().find(|p| p["order"].as_i64() == Some(o))))
            .or_else(|| arr.first())
    });

    let acc_bal = to_f64(&acc["balance"], f64::NAN);
    let phase_start_opt = active_phase
        .map(|p| to_f64(&p["startingBalance"], f64::NAN))
        .filter(|v| v.is_finite());
    let init_bal = item["challenge"]["initialBalance"]
        .as_f64()
        .or_else(|| {
            item["challenge"]["initialBalance"]
                .as_str()
                .and_then(|s| s.parse::<f64>().ok())
        })
        .or(phase_start_opt)
        .or_else(|| acc_bal.is_finite().then_some(acc_bal))
        .unwrap_or(0.0);
    let phase_start = phase_start_opt.unwrap_or(init_bal);
    let balance = if acc_bal.is_finite() {
        acc_bal
    } else {
        init_bal
    };
    let label = {
        let a_lbl = resolve_propr_localized_text(&acc["label"], "");
        if !a_lbl.is_empty() {
            a_lbl
        } else {
            resolve_propr_localized_text(&item["challenge"]["name"], "Propr Challenge")
        }
    };
    let default_phase = format!("Phase {}", active_order.unwrap_or(1));
    let phase_name = phase_cfg
        .map(|p| resolve_propr_localized_text(&p["name"], &default_phase))
        .unwrap_or(default_phase);
    let slug = resolve_propr_localized_text(&item["challenge"]["slug"], "");
    let exchange = {
        let a_ex = resolve_propr_localized_text(&acc["exchange"], "");
        if !a_ex.is_empty() {
            a_ex
        } else {
            resolve_propr_localized_text(&item["challenge"]["exchange"], "hyperliquid")
        }
    };
    let currency = {
        let a_cur = resolve_propr_localized_text(&acc["currency"], "");
        if !a_cur.is_empty() {
            a_cur
        } else {
            resolve_propr_localized_text(&item["challenge"]["currency"], "USDC")
        }
    };
    let dd_type = if phase_cfg.is_some_and(|p| {
        p["drawdownType"]
            .as_str()
            .is_some_and(|s| s.eq_ignore_ascii_case("trailing"))
    }) {
        "trailing"
    } else {
        "static"
    };
    let profit_target = phase_cfg
        .and_then(|p| (!p["profitTargetPercent"].is_null()).then(|| to_f64(&p["profitTargetPercent"], 10.0)));

    Some(json!({
        "accountId": account_id,
        "kind": "challenge",
        "status": resolve_propr_localized_text(&item["status"], "active"),
        "label": label,
        "slug": if slug.is_empty() { Value::Null } else { json!(slug) },
        "phaseName": phase_name,
        "exchange": exchange,
        "currency": currency,
        "initialBalance": init_bal,
        "phaseStartingBalance": phase_start,
        "balance": balance,
        "highWaterMark": to_f64(&acc["highWaterMark"], init_bal.max(balance)),
        "crossPositionMargin": to_f64(&acc["crossPositionMargin"], 0.0),
        "crossOrderMargin": to_f64(&acc["crossOrderMargin"], 0.0),
        "isolatedPositionMargin": to_f64(&acc["isolatedPositionMargin"], 0.0),
        "isolatedOrderMargin": to_f64(&acc["isolatedOrderMargin"], 0.0),
        "drawdownType": dd_type,
        "maxDrawdownPercent": phase_cfg.map(|p| to_f64(&p["maxDrawdownPercent"], 6.0)).unwrap_or(6.0),
        "maxDailyLossPercent": phase_cfg.map(|p| to_f64(&p["maxDailyLossPercent"], 3.0)).unwrap_or(3.0),
        "profitTargetPercent": profit_target,
        "profitSplitPercent": null,
        "kycRequired": false,
        "startedAt": item.get("startedAt").or_else(|| item.get("createdAt")).cloned().unwrap_or(Value::Null),
        "updatedAt": acc.get("updatedAt").or_else(|| item.get("updatedAt")).cloned().unwrap_or(Value::Null)
    }))
}

fn sort_accounts_by_priority(accounts: &mut [Value]) {
    let rank = |a: &Value| -> u8 {
        let is_active = a["status"]
            .as_str()
            .is_some_and(|s| s.eq_ignore_ascii_case("active"));
        let kind = a["kind"].as_str().unwrap_or("");
        let is_funded = kind == "funded_a_book" || kind == "funded_b_book";
        if is_funded && is_active {
            0
        } else if !is_funded && is_active {
            1
        } else if is_funded {
            2
        } else {
            3
        }
    };
    accounts.sort_by_key(|a| rank(a));
}

fn compute_breach_price(
    equity_limit: f64,
    equity: f64,
    mark: f64,
    qty: f64,
    is_long: bool,
) -> Option<f64> {
    let abs_qty = qty.abs();
    if !equity_limit.is_finite() || !equity.is_finite() || !mark.is_finite() || abs_qty <= 0.0 {
        return None;
    }
    let buffer = equity - equity_limit;
    if buffer <= 0.0 {
        return None;
    }
    let offset = buffer / abs_qty;
    let price = if is_long { mark - offset } else { mark + offset };
    Some(price.max(0.0))
}

pub fn derive_propr_live_metrics(
    account: &Value,
    open_positions: &[Value],
    daily_metrics: &Value,
    marks: &HashMap<String, f64>,
) -> (Vec<Value>, Value) {
    let mmr = PROPR_MAINTENANCE_MARGIN_RATE;
    struct Interim<'a> {
        raw: &'a Value,
        is_long: bool,
        entry_price: f64,
        break_even_price: f64,
        mark_price: f64,
        qty: f64,
        leverage: f64,
        margin_used: f64,
        unrealized_pnl: f64,
        realized_pnl: f64,
        notional_value: f64,
        roe: f64,
        maint_margin: f64,
        isolated_liq: f64,
        fees: f64,
        funding: f64,
    }

    let mut interim = Vec::with_capacity(open_positions.len());
    for p in open_positions {
        let qty = to_f64(&p["quantity"], 0.0).abs();
        let st = p["status"].as_str().unwrap_or("");
        if st != "open" || qty <= 0.0 {
            continue;
        }
        let pos_side = p["positionSide"].as_str().unwrap_or("long");
        let is_long = pos_side != "short";
        let sign = if is_long { 1.0 } else { -1.0 };
        let entry_price = to_f64(&p["entryPrice"], 0.0);
        let rest_mark = to_f64(&p["markPrice"], entry_price);
        let asset = p["asset"].as_str().unwrap_or("");
        let base = p["base"].as_str().unwrap_or("");
        let live_mark = marks
            .get(asset)
            .or_else(|| marks.get(base))
            .copied()
            .filter(|m| m.is_finite() && *m > 0.0)
            .unwrap_or_else(|| {
                if rest_mark.is_finite() && rest_mark > 0.0 {
                    rest_mark
                } else {
                    entry_price
                }
            });
        let leverage = to_f64(&p["leverage"], 1.0).max(1.0);
        let margin_used = to_f64(&p["marginUsed"], 0.0);
        let unrealized_pnl = sign * qty * (live_mark - entry_price);
        let notional_value = qty * live_mark;
        let roe = if margin_used > 0.0 {
            unrealized_pnl / margin_used
        } else {
            0.0
        };
        let maint_margin = notional_value * mmr;
        let inv = 1.0 / leverage;
        let isolated_liq = if is_long {
            (entry_price * (1.0 - inv + mmr)).max(0.0)
        } else {
            (entry_price * (1.0 + inv - mmr)).max(0.0)
        };
        interim.push(Interim {
            raw: p,
            is_long,
            entry_price,
            break_even_price: to_f64(&p["breakEvenPrice"], entry_price),
            mark_price: live_mark,
            qty,
            leverage,
            margin_used,
            unrealized_pnl,
            realized_pnl: to_f64(&p["realizedPnl"], 0.0),
            notional_value,
            roe,
            maint_margin,
            isolated_liq,
            fees: to_f64(&p["cumulativeTradingFees"], 0.0),
            funding: to_f64(&p["cumulativeFunding"], 0.0),
        });
    }

    let total_unrealized: f64 = interim.iter().map(|i| i.unrealized_pnl).sum();
    let cross_unrealized: f64 = interim
        .iter()
        .filter(|i| i.raw["marginMode"].as_str() == Some("cross"))
        .map(|i| i.unrealized_pnl)
        .sum();
    let total_mm: f64 = interim.iter().map(|i| i.maint_margin).sum();

    let balance = to_f64(&account["balance"], 0.0);
    let iso_pos_margin = to_f64(&account["isolatedPositionMargin"], 0.0);
    let cross_pos_margin = to_f64(&account["crossPositionMargin"], 0.0);
    let cross_ord_margin = to_f64(&account["crossOrderMargin"], 0.0);
    let iso_ord_margin = to_f64(&account["isolatedOrderMargin"], 0.0);

    let equity = balance + total_unrealized + iso_pos_margin;
    let cross_wallet = balance + cross_unrealized;
    let available_balance =
        (cross_wallet - cross_pos_margin - cross_ord_margin - iso_ord_margin).max(0.0);
    let margin_ratio = if cross_wallet <= 0.0 {
        1.0
    } else {
        total_mm / cross_wallet
    };

    let initial_balance = to_f64(&account["initialBalance"], balance).max(1.0);
    let phase_start = {
        let p = to_f64(&account["phaseStartingBalance"], initial_balance);
        if p > 0.0 {
            p
        } else {
            initial_balance
        }
        .max(1.0)
    };
    let high_water_mark = to_f64(&account["highWaterMark"], initial_balance).max(equity);
    let max_dd_pct = to_f64(&account["maxDrawdownPercent"], 6.0);
    let max_daily_pct = to_f64(&account["maxDailyLossPercent"], 3.0);
    let dd_type = account["drawdownType"].as_str().unwrap_or("static");

    let dd_amount = (max_dd_pct / 100.0) * initial_balance;
    let dd_limit = if dd_type == "trailing" {
        (high_water_mark - dd_amount).min(initial_balance)
    } else {
        initial_balance - dd_amount
    };

    let daily_start = if !daily_metrics.is_null() {
        to_f64(&daily_metrics["startingBalance"], balance)
    } else {
        balance
    };
    let daily_iso = if !daily_metrics.is_null() {
        to_f64(&daily_metrics["startingIsolatedPositionMargin"], 0.0)
    } else {
        0.0
    };
    let daily_loss_base = (daily_start + daily_iso).max(1.0);
    let daily_limit = if max_daily_pct > 0.0 {
        daily_loss_base - (max_daily_pct / 100.0) * daily_loss_base
    } else {
        0.0
    };

    let dd_ref = if dd_type == "trailing" {
        high_water_mark
    } else {
        phase_start
    };
    let dd_used_pct = ((dd_ref - equity).max(0.0) / phase_start) * 100.0;
    let daily_used_pct = if max_daily_pct > 0.0 {
        ((daily_loss_base - equity).max(0.0) / daily_loss_base) * 100.0
    } else {
        0.0
    };
    let profit_target_pct_val = ((equity - phase_start) / phase_start) * 100.0;
    let profit_target_cfg = account["profitTargetPercent"]
        .as_f64()
        .filter(|v| v.is_finite() && *v > 0.0);
    let profit_target_eq = profit_target_cfg.map(|p| phase_start * (1.0 + p / 100.0));
    let profit_remaining = profit_target_eq.map(|eq| (eq - equity).max(0.0));

    let daily_buf = if max_daily_pct > 0.0 {
        equity - daily_limit
    } else {
        f64::INFINITY
    };
    let dd_buf = equity - dd_limit;
    let binding_limit = if max_daily_pct > 0.0 && daily_buf <= dd_buf {
        "daily"
    } else {
        "drawdown"
    };
    let binding_buf = if binding_limit == "daily" {
        daily_buf
    } else {
        dd_buf
    };
    let peak_util = (if max_daily_pct > 0.0 {
        daily_used_pct / max_daily_pct
    } else {
        0.0
    })
    .max(if max_dd_pct > 0.0 {
        dd_used_pct / max_dd_pct
    } else {
        0.0
    });
    let status_tone = if binding_buf <= 0.0 || peak_util >= 0.8 {
        "danger"
    } else if peak_util >= 0.5 {
        "warn"
    } else {
        "safe"
    };

    let derived_positions: Vec<Value> = interim
        .iter()
        .map(|item| {
            let mut liq = item.isolated_liq;
            if item.raw["marginMode"].as_str() == Some("cross") && item.qty > 0.0 {
                let other_mm = total_mm - item.maint_margin;
                let wallet_excl = cross_wallet - item.unrealized_pnl;
                liq = if item.is_long {
                    ((item.entry_price * item.qty + other_mm - wallet_excl)
                        / (item.qty * (1.0 - mmr)))
                        .max(0.0)
                } else {
                    ((wallet_excl + item.entry_price * item.qty - other_mm)
                        / (item.qty * (1.0 + mmr)))
                        .max(0.0)
                };
            }
            let daily_breach = if max_daily_pct > 0.0 {
                compute_breach_price(daily_limit, equity, item.mark_price, item.qty, item.is_long)
            } else {
                None
            };
            let dd_breach =
                compute_breach_price(dd_limit, equity, item.mark_price, item.qty, item.is_long);

            json!({
                "positionId": item.raw["positionId"],
                "asset": item.raw["asset"],
                "base": item.raw["base"],
                "quote": item.raw["quote"],
                "exchange": item.raw["exchange"],
                "positionSide": item.raw["positionSide"],
                "marginMode": item.raw["marginMode"],
                "leverage": item.leverage,
                "quantity": item.qty,
                "entryPrice": item.entry_price,
                "breakEvenPrice": item.break_even_price,
                "markPrice": item.mark_price,
                "marginUsed": item.margin_used,
                "unrealizedPnl": item.unrealized_pnl,
                "realizedPnl": item.realized_pnl,
                "notionalValue": item.notional_value,
                "roe": item.roe,
                "maintMargin": item.maint_margin,
                "liquidationPrice": liq,
                "dailyBreachPrice": daily_breach,
                "drawdownBreachPrice": dd_breach,
                "cumulativeTradingFees": item.fees,
                "cumulativeFunding": item.funding
            })
        })
        .collect();

    let risk = json!({
        "balance": balance,
        "equity": equity,
        "crossWallet": cross_wallet,
        "availableBalance": available_balance,
        "totalUnrealizedPnl": total_unrealized,
        "crossUnrealizedPnl": cross_unrealized,
        "totalMaintMargin": total_mm,
        "marginRatio": margin_ratio,
        "highWaterMark": high_water_mark,
        "initialBalance": initial_balance,
        "phaseStartingBalance": phase_start,
        "dailyLossBase": daily_loss_base,
        "dailyLimit": daily_limit,
        "dailyBufferUsd": if daily_buf.is_finite() { daily_buf } else { dd_buf },
        "dailyLossUsedPct": daily_used_pct,
        "ddAmount": dd_amount,
        "ddLimit": dd_limit,
        "ddBufferUsd": dd_buf,
        "drawdownUsedPct": dd_used_pct,
        "drawdownType": dd_type,
        "maxDrawdownPercent": max_dd_pct,
        "maxDailyLossPercent": max_daily_pct,
        "profitTargetPercent": profit_target_cfg,
        "profitTargetPct": profit_target_pct_val,
        "profitTargetEquity": profit_target_eq,
        "profitRemainingUsd": profit_remaining,
        "bindingLimit": binding_limit,
        "bindingBufferUsd": binding_buf,
        "statusTone": status_tone
    });

    (derived_positions, risk)
}

pub fn unconfigured_propr_snapshot() -> Value {
    json!({
        "ok": true,
        "configured": false,
        "fetchedAt": chrono::Utc::now().timestamp_millis(),
        "stale": false,
        "env": "live",
        "health": null,
        "user": null,
        "accounts": [],
        "selectedAccountId": null,
        "selectedAccount": null,
        "dailyMetrics": null,
        "leverageLimits": default_leverage_limits(),
        "openPositions": [],
        "closedPositions": [],
        "openOrders": [],
        "recentOrders": [],
        "trades": [],
        "derivedPositions": [],
        "derivedRisk": null,
        "marks": {},
        "error": null
    })
}

pub async fn fetch_propr_snapshot(
    state: &Arc<AppState>,
    creds: &ProprCredentials,
    requested_account_id: Option<&str>,
    force_refresh: bool,
) -> Result<Value, ProprApiError> {
    let now_ms = chrono::Utc::now().timestamp_millis();
    let cached_prev = state.propr_cache.lock().clone();
    if !force_refresh {
        if let Some(ref cached) = cached_prev {
            if cached["fetchedAt"].as_i64().is_some_and(|t| now_ms - t < 5_000)
                && requested_account_id
                    .is_none_or(|id| cached["selectedAccountId"].as_str() == Some(id))
            {
                return Ok(cached.clone());
            }
        }
    }

    let (health_res, user_res, lev_res, funded_res, challenge_res) = tokio::join!(
        propr_request(state, "GET", "/health/services", creds, None),
        propr_request(state, "GET", "/users/me", creds, None),
        propr_request(state, "GET", "/leverage-limits/effective", creds, None),
        propr_request(state, "GET", "/book-account-issuances?limit=50", creds, None),
        propr_request(state, "GET", "/challenge-attempts?limit=50", creds, None),
    );
    let user = match user_res {
        Ok(u) => u,
        Err(err) => {
            if let Some(mut stale) = cached_prev {
                if let Some(obj) = stale.as_object_mut() {
                    obj.insert("stale".into(), json!(true));
                    obj.insert("error".into(), json!(err.message));
                }
                return Ok(stale);
            }
            return Err(err);
        }
    };
    let health = health_res.ok();
    let lev = lev_res.unwrap_or_else(|_| default_leverage_limits());

    let mut accounts: Vec<Value> = Vec::new();
    let mut seen_ids = HashSet::new();
    if let Ok(v) = funded_res {
        if let Some(arr) = v["data"].as_array() {
            for item in arr {
                if let Some(summary) = map_issuance_to_summary(item) {
                    if let Some(id) = summary["accountId"].as_str() {
                        if seen_ids.insert(id.to_string()) {
                            accounts.push(summary);
                        }
                    }
                }
            }
        }
    }
    if let Ok(v) = challenge_res {
        if let Some(arr) = v["data"].as_array() {
            for item in arr {
                if let Some(summary) = map_attempt_to_summary(item) {
                    if let Some(id) = summary["accountId"].as_str() {
                        if seen_ids.insert(id.to_string()) {
                            accounts.push(summary);
                        }
                    }
                }
            }
        }
    }
    sort_accounts_by_priority(&mut accounts);

    let selected_id = requested_account_id
        .filter(|id| accounts.iter().any(|a| a["accountId"].as_str() == Some(*id)))
        .map(String::from)
        .or_else(|| {
            accounts
                .first()
                .and_then(|a| a["accountId"].as_str())
                .map(String::from)
        });

    let mut positions_unavailable = true;
    let mut all_positions: Vec<Value> = Vec::new();
    let mut recent_orders: Vec<Value> = Vec::new();
    let mut open_orders: Vec<Value> = Vec::new();
    let mut trades: Vec<Value> = Vec::new();
    let mut daily_metrics = Value::Null;
    let mut marks: HashMap<String, f64> = state.propr_ws.get_latest_marks();

    if let Some(ref aid) = selected_id {
        let enc_aid = encode_uri_component(aid);
        let p_dm = format!("/accounts/{enc_aid}/daily-metrics");
        let p_pos = format!("/accounts/{enc_aid}/positions?limit=100");
        let p_ord = format!("/accounts/{enc_aid}/orders?limit=50");
        let p_tr = format!("/accounts/{enc_aid}/trades?limit=100");
        let (dm_r, pos_r, ord_r, tr_r) = tokio::join!(
            propr_request(state, "GET", &p_dm, creds, None),
            propr_request(state, "GET", &p_pos, creds, None),
            propr_request(state, "GET", &p_ord, creds, None),
            propr_request(state, "GET", &p_tr, creds, None),
        );
        if let Ok(dm) = dm_r {
            daily_metrics = dm;
        }
        if let Ok(pos) = pos_r {
            if let Some(arr) = pos["data"].as_array() {
                positions_unavailable = false;
                all_positions = arr.clone();
                for p in arr {
                    if let (Some(ast), Some(mp)) = (
                        p["asset"].as_str(),
                        p["markPrice"]
                            .as_f64()
                            .or_else(|| p["markPrice"].as_str().and_then(|s| s.parse().ok())),
                    ) {
                        if mp > 0.0 {
                            marks.entry(ast.into()).or_insert(mp);
                        }
                    }
                }
            }
        }
        if let Ok(ord) = ord_r {
            if let Some(arr) = ord["data"].as_array() {
                recent_orders = arr.clone();
                open_orders = arr
                    .iter()
                    .filter(|o| {
                        matches!(
                            o["status"].as_str(),
                            Some("open" | "pending" | "partially_filled")
                        )
                    })
                    .cloned()
                    .collect();
            }
        }
        if let Ok(tr) = tr_r {
            if let Some(arr) = tr["data"].as_array() {
                trades = arr.clone();
            }
        }
    }

    let mut open_positions: Vec<Value> = Vec::new();
    let mut open_pos_ids: HashSet<String> = HashSet::new();
    for p in &all_positions {
        let qty = to_f64(&p["quantity"], 0.0).abs();
        let st = p["status"].as_str().unwrap_or("");
        if st == "open" && qty > 0.0 {
            if let Some(pid) = p["positionId"].as_str() {
                open_pos_ids.insert(pid.to_string());
            }
            let mut open = p.clone();
            if let (Some(aid), Some(pid)) = (selected_id.as_deref(), p["positionId"].as_str()) {
                open["autoBreakEven"] =
                    json!(super::break_even::tracked(state, &creds.env, aid, pid));
                // Only a taker fill on this position is relevant to a market exit.
                // The position's own tradingFeeRate could be a maker rate.
                if let Some(fill) = trades
                    .iter()
                    .filter(|t| {
                        t["positionId"] == pid
                            && t["liquidityType"] == "taker"
                            && t["asset"] == p["asset"]
                            && (0.0..1.0).contains(&to_f64(&t["feeRate"], f64::NAN))
                    })
                    .max_by_key(|t| t["executedAt"].as_str())
                {
                    open["lastTakerRate"] = fill["feeRate"].clone();
                }
            }
            open_positions.push(open);
        }
    }
    let closed_positions: Vec<Value> = all_positions
        .iter()
        .filter(|p| {
            p["positionId"]
                .as_str()
                .is_none_or(|pid| !open_pos_ids.contains(pid))
        })
        .cloned()
        .collect();

    let selected_acc = selected_id
        .as_deref()
        .and_then(|id| accounts.iter().find(|a| a["accountId"].as_str() == Some(id)))
        .cloned();

    let (derived_positions, derived_risk) = match selected_acc.as_ref() {
        Some(acc) => derive_propr_live_metrics(acc, &open_positions, &daily_metrics, &marks),
        None => (Vec::new(), Value::Null),
    };

    let snapshot = json!({
        "ok": true,
        "configured": true,
        "fetchedAt": now_ms,
        "stale": false,
        "env": creds.env,
        "health": health,
        "user": user,
        "accounts": accounts,
        "selectedAccountId": selected_id,
        "selectedAccount": selected_acc,
        "dailyMetrics": daily_metrics,
        "leverageLimits": lev,
        "positionsUnavailable": positions_unavailable,
        "openPositions": open_positions,
        "closedPositions": closed_positions,
        "openOrders": open_orders,
        "recentOrders": recent_orders,
        "trades": trades,
        "derivedPositions": derived_positions,
        "derivedRisk": derived_risk,
        "marks": marks,
        "error": null
    });
    if let Some(ref aid) = selected_id {
        let snap_risk = super::safety::extract_account_risk_from_cache(Some(&snapshot), aid);
        if snap_risk.daily_loss_used_pct.is_some()
            || snap_risk.open_risk_pct.is_some()
            || snap_risk.open_margin_pct.is_some()
            || snap_risk.equity.is_some()
        {
            state.propr_risk_cache.lock().insert(aid.clone(), snap_risk);
        }
    }
    *state.propr_cache.lock() = Some(snapshot.clone());
    Ok(snapshot)
}
