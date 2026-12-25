use crate::ai::diagnostics::{build_trade_diagnostic_evidence, format_diagnostic_evidence_md};
use crate::ai::memory::{
    evaluate_pending_memories, get_asset_profile, get_pattern_analytics,
};
use crate::ai::tools::ToolExecutionOutput;
use crate::db::trade_memory_repo::{insert_trade_memory, list_trade_memories, TradeMemoryInsert};
use crate::market::instruments::{resolve_symbol, round_dec};
use crate::market::pa_config::{calculate_loss_per_lot, compute_risk_based_lot_size};
use crate::mt5::types::{Mt5AccountSummary, Mt5HistoryTrade, Mt5Position};
use crate::propr::symbol_map::resolve_propr_asset;
use crate::propr::{fetch_propr_snapshot, load_propr_credentials};
use crate::state::AppState;
use charterm_core::overview_analytics::{calculate_overview_packed, OVERVIEW_TRADE_STRIDE};
use chrono::{DateTime, Datelike, Duration, NaiveDate, NaiveDateTime, Utc};
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::Arc;

#[derive(Debug, Clone)]
pub struct UnifiedAccountData {
    pub provider: &'static str,
    pub source: String,
    pub account: Mt5AccountSummary,
    pub positions: Vec<Mt5Position>,
    pub history: Vec<Mt5HistoryTrade>,
    pub propr_snapshot: Option<Value>,
}

fn val_f64(v: &Value) -> f64 {
    v.as_f64()
        .or_else(|| v.as_str().and_then(|s| s.parse().ok()))
        .unwrap_or(0.0)
}

fn val_opt_f64(v: &Value) -> Option<f64> {
    v.as_f64()
        .or_else(|| v.as_str().and_then(|s| s.trim().parse::<f64>().ok()))
        .filter(|n| n.is_finite())
}

fn non_empty_str<'a>(v: &'a Value) -> Option<&'a str> {
    v.as_str().map(str::trim).filter(|s| !s.is_empty())
}

fn hash_propr_id_to_number(raw_id: &str) -> i64 {
    let mut hash: u32 = 2_166_136_261;
    for unit in raw_id.encode_utf16() {
        hash ^= u32::from(unit);
        hash = hash.wrapping_mul(16_777_619);
    }
    10_000_000 + i64::from(hash % 89_999_999)
}

fn to_charterm_display_symbol(asset: &str, base: Option<&str>) -> String {
    let trimmed = asset.trim();
    if !trimmed.is_empty() {
        let meta = resolve_propr_asset(trimmed);
        if !meta.charterm_symbol.is_empty() {
            return meta.charterm_symbol;
        }
    }
    let clean_base = base
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(trimmed)
        .to_ascii_uppercase();
    let stripped = clean_base.strip_prefix("XYZ:").unwrap_or(&clean_base);
    if stripped.ends_with("USD") {
        stripped.to_string()
    } else {
        format!("{stripped}USD")
    }
}

fn is_closing_fill_type(fill_type: &str) -> bool {
    matches!(
        fill_type.to_ascii_lowercase().as_str(),
        "close" | "reduce" | "liquidation" | "flip"
    )
}

fn build_propr_history_trades(
    closed_positions: &[Value],
    trades: &[Value],
) -> Vec<Mt5HistoryTrade> {
    let mut trades_by_pos: HashMap<&str, Vec<&Value>> = HashMap::new();
    for t in trades {
        if let Some(pid) = non_empty_str(&t["positionId"]) {
            trades_by_pos.entry(pid).or_default().push(t);
        }
    }

    let mut result = Vec::with_capacity(closed_positions.len());
    let mut covered_position_ids: HashSet<&str> = HashSet::new();

    // 1. Reconstruct full round-trip trades from closed positions + their executions
    for (idx, pos) in closed_positions.iter().enumerate() {
        let pos_id = non_empty_str(&pos["positionId"]);
        if let Some(pid) = pos_id {
            covered_position_ids.insert(pid);
        }

        let mut pos_trades = pos_id
            .and_then(|pid| trades_by_pos.get(pid))
            .cloned()
            .unwrap_or_default();
        pos_trades.sort_by(|a, b| {
            let ta = non_empty_str(&a["executedAt"])
                .or_else(|| non_empty_str(&a["createdAt"]))
                .unwrap_or("");
            let tb = non_empty_str(&b["executedAt"])
                .or_else(|| non_empty_str(&b["createdAt"]))
                .unwrap_or("");
            ta.cmp(tb)
        });

        let open_fill = pos_trades
            .iter()
            .copied()
            .find(|t| t["type"].as_str().is_some_and(|s| s.eq_ignore_ascii_case("open")))
            .or_else(|| pos_trades.first().copied());
        let close_fills: Vec<&Value> = pos_trades
            .iter()
            .copied()
            .filter(|t| t["type"].as_str().is_some_and(is_closing_fill_type))
            .collect();
        let last_close_fill = close_fills
            .last()
            .copied()
            .or_else(|| pos_trades.last().copied());

        let total_close_qty: f64 = close_fills
            .iter()
            .map(|t| val_f64(&t["quantity"]).max(val_f64(&t["size"])).abs())
            .sum();
        let volume = if total_close_qty > 0.0 {
            total_close_qty
        } else {
            open_fill
                .map(|t| val_f64(&t["quantity"]).max(val_f64(&t["size"])).abs())
                .filter(|q| *q > 0.0)
                .unwrap_or_else(|| val_f64(&pos["quantity"]).abs())
        };

        let entry_price = val_opt_f64(&pos["entryPrice"])
            .filter(|p| *p > 0.0)
            .or_else(|| open_fill.and_then(|t| val_opt_f64(&t["price"])))
            .unwrap_or(0.0);
        let weighted_close_price = if total_close_qty > 0.0 {
            close_fills
                .iter()
                .map(|t| {
                    val_f64(&t["quantity"]).max(val_f64(&t["size"])).abs() * val_f64(&t["price"])
                })
                .sum::<f64>()
                / total_close_qty
        } else {
            last_close_fill
                .and_then(|t| val_opt_f64(&t["price"]))
                .or_else(|| val_opt_f64(&pos["markPrice"]))
                .filter(|p| *p > 0.0)
                .unwrap_or(entry_price)
        };

        let realized_pnl = val_f64(&pos["realizedPnl"]);
        let total_fees = val_opt_f64(&pos["cumulativeTradingFees"]).unwrap_or_else(|| {
            pos_trades
                .iter()
                .map(|t| val_f64(&t["fee"]).abs())
                .sum()
        });
        let funding = val_f64(&pos["cumulativeFunding"]);

        let open_time = non_empty_str(&pos["createdAt"])
            .or_else(|| open_fill.and_then(|t| non_empty_str(&t["executedAt"])))
            .or_else(|| non_empty_str(&pos["closedAt"]))
            .unwrap_or("")
            .to_string();
        let close_time = non_empty_str(&pos["closedAt"])
            .or_else(|| last_close_fill.and_then(|t| non_empty_str(&t["executedAt"])))
            .or_else(|| non_empty_str(&pos["updatedAt"]))
            .unwrap_or(&open_time)
            .to_string();

        let asset = non_empty_str(&pos["asset"]).unwrap_or("BTC");
        let base = non_empty_str(&pos["base"]);
        let side_raw = non_empty_str(&pos["positionSide"])
            .or_else(|| non_empty_str(&pos["side"]))
            .unwrap_or("long");
        let side = if side_raw.eq_ignore_ascii_case("short") || side_raw.eq_ignore_ascii_case("sell")
        {
            "SELL"
        } else {
            "BUY"
        };
        let margin_mode = non_empty_str(&pos["marginMode"])
            .unwrap_or("cross")
            .to_ascii_uppercase();
        let leverage = val_opt_f64(&pos["leverage"]).unwrap_or(1.0);
        let reason_suffix = non_empty_str(&pos["closeReason"])
            .map(|r| format!(" ({r})"))
            .unwrap_or_default();
        let ticket = pos_id
            .map(hash_propr_id_to_number)
            .unwrap_or_else(|| (idx + 1) as i64);

        result.push(Mt5HistoryTrade {
            ticket,
            symbol: to_charterm_display_symbol(asset, base),
            side: side.to_string(),
            volume,
            open_price: entry_price,
            close_price: weighted_close_price,
            sl: None,
            tp: None,
            profit: realized_pnl,
            swap: funding,
            commission: -total_fees.abs(),
            open_time: if open_time.is_empty() {
                None
            } else {
                Some(open_time)
            },
            close_time,
            comment: Some(format!(
                "Propr {margin_mode} {leverage}x · {asset}{reason_suffix}"
            )),
        });
    }

    // 2. Include realized partial closes / reductions from trades whose position isn't in closedPositions
    for (idx, t) in trades.iter().enumerate() {
        if let Some(pid) = non_empty_str(&t["positionId"]) {
            if covered_position_ids.contains(pid) {
                continue;
            }
        }
        let Some(fill_type) = non_empty_str(&t["type"]) else {
            continue;
        };
        if !is_closing_fill_type(fill_type) {
            continue;
        }
        let close_price = val_f64(&t["price"]);
        let open_price = val_opt_f64(&t["markPriceAtOrder"])
            .filter(|p| *p > 0.0)
            .unwrap_or(close_price);
        let side_raw = non_empty_str(&t["positionSide"])
            .or_else(|| non_empty_str(&t["side"]))
            .unwrap_or("long");
        let side = if side_raw.eq_ignore_ascii_case("short") || side_raw.eq_ignore_ascii_case("sell")
        {
            "SELL"
        } else {
            "BUY"
        };
        let asset = non_empty_str(&t["asset"]).unwrap_or("BTC");
        let base = non_empty_str(&t["base"]);
        let created_at = non_empty_str(&t["createdAt"]).map(str::to_string);
        let close_time = non_empty_str(&t["executedAt"])
            .or(created_at.as_deref())
            .unwrap_or("")
            .to_string();
        let liq = non_empty_str(&t["liquidityType"]).unwrap_or("taker");
        let ticket = non_empty_str(&t["tradeId"])
            .map(hash_propr_id_to_number)
            .unwrap_or_else(|| (closed_positions.len() + idx + 1) as i64);

        result.push(Mt5HistoryTrade {
            ticket,
            symbol: to_charterm_display_symbol(asset, base),
            side: side.to_string(),
            volume: val_f64(&t["quantity"]).max(val_f64(&t["size"])).abs(),
            open_price,
            close_price,
            sl: None,
            tp: None,
            profit: val_f64(&t["realizedPnl"]),
            swap: 0.0,
            commission: -val_f64(&t["fee"]).abs(),
            open_time: created_at,
            close_time,
            comment: Some(format!(
                "Propr {} ({liq}) · {asset}",
                fill_type.to_ascii_uppercase()
            )),
        });
    }

    result.sort_by(|a, b| b.close_time.cmp(&a.close_time));
    result
}

fn adapt_propr_to_unified(snap: &Value) -> Option<UnifiedAccountData> {
    if !snap["configured"].as_bool().unwrap_or(false) {
        return None;
    }
    let acc = snap.get("selectedAccount").filter(|v| !v.is_null())?;
    let dm = &snap["dailyMetrics"];
    let dr = &snap["derivedRisk"];
    let env = snap["env"].as_str().unwrap_or("live");
    let balance = val_f64(&dr["balance"])
        .max(val_f64(&acc["balance"]))
        .max(val_f64(&dm["startingBalance"]))
        .max(val_f64(&acc["initialBalance"]));
    let equity = val_f64(&dr["equity"]).max(balance);
    let floating = equity - balance;
    let margin_used = val_f64(&acc["isolatedPositionMargin"])
        + val_f64(&acc["crossPositionMargin"])
        + val_f64(&acc["isolatedOrderMargin"])
        + val_f64(&acc["crossOrderMargin"]);

    let summary = Mt5AccountSummary {
        login: 0,
        name: acc["label"]
            .as_str()
            .or_else(|| acc["accountId"].as_str())
            .map(str::to_string),
        broker: "Propr".to_string(),
        server: format!("propr-{env}"),
        currency: acc["currency"].as_str().unwrap_or("USDC").to_string(),
        balance,
        equity,
        margin: margin_used,
        free_margin: val_f64(&dr["availableBalance"]).max((equity - margin_used).max(0.0)),
        margin_level: if margin_used > 0.0 {
            (equity / margin_used) * 100.0
        } else {
            0.0
        },
        floating_profit: floating,
        leverage: 50,
        is_live: env == "live",
        initial_balance: Some(val_f64(&acc["initialBalance"])).filter(|v| *v > 0.0),
        total_realized_profit: None,
        last_updated: Utc::now().to_rfc3339(),
    };

    let positions = snap["derivedPositions"]
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .enumerate()
        .map(|(i, p)| {
            let side_raw = p["positionSide"]
                .as_str()
                .or_else(|| p["side"].as_str())
                .unwrap_or("long");
            let side = if side_raw.eq_ignore_ascii_case("short") || side_raw.eq_ignore_ascii_case("sell") {
                "SELL"
            } else {
                "BUY"
            };
            Mt5Position {
                ticket: (i + 1) as i64,
                symbol: p["asset"].as_str().unwrap_or("BTC").to_string(),
                side: side.to_string(),
                volume: val_f64(&p["quantity"]).max(val_f64(&p["absQty"])).abs(),
                open_price: val_f64(&p["entryPrice"]),
                current_price: val_f64(&p["markPrice"]),
                sl: val_f64(&p["slPrice"]),
                tp: val_f64(&p["tpPrice"]),
                profit: val_f64(&p["unrealizedPnl"]),
                swap: 0.0,
                commission: val_f64(&p["cumulativeTradingFees"]).max(val_f64(&p["feesPaid"])),
                open_time: p["openedAt"].as_str().unwrap_or("").to_string(),
                comment: p["positionId"].as_str().map(str::to_string),
            }
        })
        .collect();

    let empty_slice: [Value; 0] = [];
    let closed_positions = snap["closedPositions"]
        .as_array()
        .map(Vec::as_slice)
        .unwrap_or(&empty_slice);
    let raw_trades = snap["trades"]
        .as_array()
        .map(Vec::as_slice)
        .unwrap_or(&empty_slice);
    let history = build_propr_history_trades(closed_positions, raw_trades);

    Some(UnifiedAccountData {
        provider: "propr",
        source: format!("propr-{env}"),
        account: summary,
        positions,
        history,
        propr_snapshot: Some(snap.clone()),
    })
}

async fn fetch_propr_unified(state: &Arc<AppState>, account_id: Option<&str>) -> Option<UnifiedAccountData> {
    let (creds_opt, _) = load_propr_credentials(state);
    let creds = creds_opt?;
    let snap = fetch_propr_snapshot(state, &creds, account_id, false)
        .await
        .ok()?;
    adapt_propr_to_unified(&snap)
}

pub async fn load_account_data_for_tools(
    state: &Arc<AppState>,
    source: &str,
    account_id: Option<&str>,
) -> Result<UnifiedAccountData, String> {
    let clean_id = account_id.map(str::trim).filter(|s| !s.is_empty());
    if source == "propr" || (source == "auto" && clean_id.is_some()) {
        if let Some(propr) = fetch_propr_unified(state, clean_id).await {
            return Ok(propr);
        }
        if source == "propr" {
            return Err("Chưa cấu hình Propr API key hoặc chưa có tài khoản Propr hoạt động.".into());
        }
    }

    let snap = state.mt5_worker.latest_snapshot();
    if source == "auto" && !snap.connected {
        if let Some(propr) = fetch_propr_unified(state, clean_id).await {
            return Ok(propr);
        }
    }

    let account = snap.account.unwrap_or_else(|| Mt5AccountSummary {
        login: 0,
        name: Some("Default Demo".into()),
        broker: "Charterm Local".into(),
        server: "Offline".into(),
        currency: "USD".into(),
        balance: 10_000.0,
        equity: 10_000.0,
        margin: 0.0,
        free_margin: 10_000.0,
        margin_level: 0.0,
        floating_profit: 0.0,
        leverage: 100,
        is_live: false,
        initial_balance: Some(10_000.0),
        total_realized_profit: None,
        last_updated: Utc::now().to_rfc3339(),
    });

    Ok(UnifiedAccountData {
        provider: "mt5",
        source: if snap.connected { "mt5-live".into() } else { "default-10k".into() },
        account,
        positions: snap.positions,
        history: snap.history,
        propr_snapshot: None,
    })
}

pub async fn run_account_size(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let raw_sym = args["symbol"].as_str().unwrap_or("XAUUSD");
    let sym = resolve_symbol(raw_sym).unwrap_or_else(|| raw_sym.trim().to_ascii_uppercase());
    let default_risk_pct = args["riskPercent"].as_f64().unwrap_or(0.5);
    let default_risk_usd = args["riskAmountUsd"].as_f64();
    let source = args["source"].as_str().unwrap_or("auto");
    let account_id = args["accountId"].as_str();

    let (balance, data_source) = match args["accountBalance"].as_f64().filter(|b| b.is_finite() && *b > 0.0) {
        Some(b) => (b, "custom".to_string()),
        None => match load_account_data_for_tools(state, source, account_id).await {
            Ok(acc) => (
                acc.account.equity.max(acc.account.balance).max(100.0),
                acc.source,
            ),
            Err(_) => (10_000.0, "default-10k".to_string()),
        },
    };

    let mut scenarios: Vec<Value> = Vec::new();
    if let Some(arr) = args["scenarios"].as_array().filter(|a| !a.is_empty()) {
        for item in arr {
            scenarios.push(item.clone());
        }
    } else if let (Some(e), Some(s)) = (args["entryPrice"].as_f64(), args["slPrice"].as_f64()) {
        scenarios.push(json!({
            "entryPrice": e,
            "slPrice": s,
            "riskPercent": default_risk_pct,
            "riskAmountUsd": default_risk_usd,
        }));
    }

    if scenarios.is_empty() {
        return ToolExecutionOutput {
            ui_output: json!({ "error": "Cần entryPrice & slPrice hoặc mảng scenarios." }),
            model_text: "ERROR: account_size requires entryPrice/slPrice or scenarios".into(),
            is_error: true,
        };
    }

    let mut computed = Vec::new();
    let mut lines = vec![format!(
        "Sizing {sym} | equity=${balance:.2} ({data_source}):"
    )];
    for (idx, sc) in scenarios.iter().enumerate() {
        let entry = sc["entryPrice"].as_f64().unwrap_or(0.0);
        let sl = sc["slPrice"].as_f64().unwrap_or(0.0);
        if !entry.is_finite()
            || !sl.is_finite()
            || entry <= 0.0
            || sl <= 0.0
            || (entry - sl).abs() < 1e-12
        {
            let msg = format!(
                "Invalid scenario {}: entryPrice ({entry}) and slPrice ({sl}) must be positive and distinct.",
                idx + 1
            );
            return ToolExecutionOutput {
                ui_output: json!({ "error": msg }),
                model_text: format!("ERROR: {msg}"),
                is_error: true,
            };
        }
        let r_pct = sc["riskPercent"].as_f64().unwrap_or(default_risk_pct);
        let r_usd = sc["riskAmountUsd"]
            .as_f64()
            .or(default_risk_usd)
            .unwrap_or_else(|| round_dec(balance * (r_pct / 100.0), 2));
        let label = sc["label"]
            .as_str()
            .map(str::to_string)
            .unwrap_or_else(|| format!("Scenario {}", idx + 1));

        let (_, _, _, pip_mult, _, _) = crate::market::pa_config::get_symbol_spec(&sym);
        let direction = if entry > sl { "BUY" } else { "SELL" };
        let dist_pips = round_dec((entry - sl).abs() * pip_mult, 1);
        let (loss_per_lot, unit_label) = calculate_loss_per_lot(&sym, entry, sl);
        let lot = compute_risk_based_lot_size(&sym, entry, sl, r_usd);
        let actual_risk = round_dec(lot * loss_per_lot, 2);
        let actual_risk_pct = if balance > 0.0 {
            round_dec((actual_risk / balance) * 100.0, 2)
        } else {
            0.0
        };
        lines.push(format!(
            "- {label}: entry={entry} sl={sl} -> lot={lot:.2} {unit_label} (risk=${r_usd:.2}, actual=${actual_risk:.2})"
        ));
        computed.push(json!({
            "label": label,
            "symbol": sym,
            "direction": direction,
            "entryPrice": entry,
            "slPrice": sl,
            "riskPercent": round_dec(r_pct, 2),
            "lotSize": lot,
            "recommendedLot": lot,
            "unitLabel": unit_label,
            "targetRiskUsd": r_usd,
            "targetRiskDollars": r_usd,
            "actualRiskUsd": actual_risk,
            "actualRiskPercent": actual_risk_pct,
            "lossPerLot": round_dec(loss_per_lot, 2),
            "lossPerLotUsd": round_dec(loss_per_lot, 2),
            "distancePips": dist_pips,
        }));
    }

    let summary_vi = lines.join("\n");
    let first = computed.first().cloned().unwrap_or_else(|| json!({}));
    let mut ui = json!({
        "kind": "account_size",
        "symbol": sym,
        "direction": first["direction"],
        "accountBalance": balance,
        "riskPercent": first["riskPercent"],
        "source": data_source,
        "lotSize": first["lotSize"],
        "recommendedLot": first["recommendedLot"],
        "targetRiskUsd": first["targetRiskUsd"],
        "targetRiskDollars": first["targetRiskDollars"],
        "actualRiskUsd": first["actualRiskUsd"],
        "actualRiskPercent": first["actualRiskPercent"],
        "lossPerLot": first["lossPerLot"],
        "distancePips": first["distancePips"],
        "scenarios": computed,
        "summaryVi": summary_vi,
    });
    if computed.len() == 1 {
        ui["entryPrice"] = first["entryPrice"].clone();
        ui["slPrice"] = first["slPrice"].clone();
    }

    ToolExecutionOutput {
        ui_output: ui,
        model_text: summary_vi,
        is_error: false,
    }
}

pub async fn run_account_risk(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let source = args["source"].as_str().unwrap_or("auto");
    let account_id = args["accountId"].as_str();
    let sym_filter = args["symbolFilter"]
        .as_str()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_ascii_uppercase);

    let data = match load_account_data_for_tools(state, source, account_id).await {
        Ok(d) => d,
        Err(e) => {
            return ToolExecutionOutput {
                ui_output: json!({ "error": e }),
                model_text: format!("ERROR: {e}"),
                is_error: true,
            };
        }
    };

    let positions: Vec<&Mt5Position> = data
        .positions
        .iter()
        .filter(|p| {
            sym_filter
                .as_deref()
                .is_none_or(|f| p.symbol.to_ascii_uppercase().contains(f))
        })
        .collect();

    let mut by_sym: BTreeMap<String, (f64, f64, usize, f64)> = BTreeMap::new();
    let mut total_lots = 0.0;
    let mut total_pnl = 0.0;
    for p in &positions {
        total_lots += p.volume;
        total_pnl += p.profit + p.swap + p.commission;
        let entry = by_sym.entry(p.symbol.clone()).or_insert((0.0, 0.0, 0, 0.0));
        if p.side.eq_ignore_ascii_case("BUY") {
            entry.0 += p.volume;
        } else {
            entry.1 += p.volume;
        }
        entry.2 += 1;
        entry.3 += p.profit;
    }

    let bal = data.account.balance.max(1.0);
    let eq = data.account.equity.max(1.0);
    let floating_dd_abs = round_dec((-data.account.floating_profit / bal) * 100.0, 2).max(0.0);
    let floating_dd_signed = round_dec((data.account.floating_profit.min(0.0) / eq) * 100.0, 2);

    let mut risk_level = "HEALTHY";
    let mut warnings: Vec<String> = Vec::new();
    if data.account.margin_level > 0.0 && data.account.margin_level < 150.0 {
        risk_level = "CRITICAL";
        warnings.push(format!("Margin Level quá thấp ({:.1}%).", data.account.margin_level));
    } else if data.account.margin_level > 0.0 && data.account.margin_level < 300.0 {
        risk_level = "WARNING";
        warnings.push(format!("Margin Level thấp ({:.1}%).", data.account.margin_level));
    }
    if floating_dd_abs >= 15.0 {
        risk_level = "CRITICAL";
        warnings.push(format!("Floating Drawdown cao ({floating_dd_signed}%)."));
    } else if floating_dd_abs >= 8.0 && risk_level != "CRITICAL" {
        risk_level = "WARNING";
        warnings.push(format!("Floating Drawdown ở mức {floating_dd_signed}%."));
    }
    if let Some(tone) = data
        .propr_snapshot
        .as_ref()
        .and_then(|s| s["derivedRisk"]["statusTone"].as_str())
    {
        if tone == "danger" {
            risk_level = "CRITICAL";
        } else if tone == "warn" && risk_level == "HEALTHY" {
            risk_level = "WARNING";
        }
    }

    let breakdown: Vec<Value> = by_sym
        .iter()
        .map(|(sym, (buy_l, sell_l, cnt, pnl))| {
            let tot = round_dec(*buy_l + *sell_l, 2);
            let rpnl = round_dec(*pnl, 2);
            json!({
                "symbol": sym,
                "totalLots": tot,
                "buyLots": round_dec(*buy_l, 2),
                "sellLots": round_dec(*sell_l, 2),
                "netLots": round_dec(*buy_l - *sell_l, 2),
                "count": cnt,
                "positions": cnt,
                "floatingProfit": rpnl,
                "floatingPnl": rpnl,
            })
        })
        .collect();

    let pos_ui: Vec<Value> = positions
        .iter()
        .map(|p| {
            json!({
                "ticket": p.ticket,
                "symbol": p.symbol,
                "type": p.side,
                "volume": p.volume,
                "openPrice": p.open_price,
                "currentPrice": p.current_price,
                "sl": p.sl,
                "tp": p.tp,
                "profit": p.profit,
                "openTime": p.open_time,
            })
        })
        .collect();

    let sym_lines: String = if by_sym.is_empty() {
        "Không có vị thế đang mở.".into()
    } else {
        by_sym
            .iter()
            .map(|(sym, (b, s, cnt, pnl))| {
                format!(
                    "- {sym}: {cnt} lệnh (Buy {b:.2} / Sell {s:.2} lot) PnL={pnl:+.2} USD"
                )
            })
            .collect::<Vec<_>>()
            .join("\n")
    };

    let summary = format!(
        "Risk Report ({} · {}): Equity=${:.2} | Balance=${:.2} | MarginLvl={:.1}% | FloatPnL={:+.2} USD (DD={:.2}%) | TotalLots={:.2}\n{}",
        data.provider.to_ascii_uppercase(),
        data.source,
        data.account.equity,
        data.account.balance,
        data.account.margin_level,
        total_pnl,
        floating_dd_abs,
        total_lots,
        sym_lines,
    );

    ToolExecutionOutput {
        ui_output: json!({
            "kind": "account_risk",
            "provider": data.provider,
            "source": data.source,
            "riskLevel": risk_level,
            "accountSummary": {
                "balance": round_dec(data.account.balance, 2),
                "equity": round_dec(data.account.equity, 2),
                "margin": round_dec(data.account.margin, 2),
                "freeMargin": round_dec(data.account.free_margin, 2),
                "marginLevel": round_dec(data.account.margin_level, 2),
                "floatingProfit": round_dec(data.account.floating_profit, 2),
                "isLive": data.account.is_live,
            },
            "equity": round_dec(data.account.equity, 2),
            "balance": round_dec(data.account.balance, 2),
            "marginLevel": round_dec(data.account.margin_level, 2),
            "floatingDrawdownPct": floating_dd_abs,
            "floatingDdPercent": floating_dd_signed,
            "openPositionsCount": positions.len(),
            "totalOpenPositions": positions.len(),
            "totalLots": round_dec(total_lots, 2),
            "totalOpenLots": round_dec(total_lots, 2),
            "symbolBreakdown": breakdown,
            "positions": pos_ui,
            "warnings": warnings,
            "proprDerivedRisk": data.propr_snapshot.as_ref().and_then(|s| s.get("derivedRisk")).cloned(),
            "summaryVi": summary,
        }),
        model_text: summary,
        is_error: false,
    }
}

fn parse_any_ts_ms(raw: &str) -> i64 {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return 0;
    }
    if let Ok(dt) = DateTime::parse_from_rfc3339(trimmed) {
        return dt.timestamp_millis();
    }
    for fmt in ["%Y.%m.%d %H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S"] {
        if let Ok(naive) = NaiveDateTime::parse_from_str(trimmed, fmt) {
            return naive.and_utc().timestamp_millis();
        }
    }
    if let Ok(d) = NaiveDate::parse_from_str(trimmed, "%Y-%m-%d") {
        return d.and_hms_opt(0, 0, 0).unwrap().and_utc().timestamp_millis();
    }
    0
}

pub async fn run_account_journal(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let period = args["period"].as_str().unwrap_or("all");
    let source = args["source"].as_str().unwrap_or("auto");
    let account_id = args["accountId"].as_str();
    let include_journal = args["includeJournal"].as_bool().unwrap_or(false);
    let include_diagnostics = args["includeDiagnostics"].as_bool().unwrap_or(false);
    let sym_filter = args["symbolFilter"]
        .as_str()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_ascii_uppercase);

    let data = match load_account_data_for_tools(state, source, account_id).await {
        Ok(d) => d,
        Err(e) => {
            return ToolExecutionOutput {
                ui_output: json!({ "error": e }),
                model_text: format!("ERROR: {e}"),
                is_error: true,
            };
        }
    };

    let now = Utc::now();
    let cutoff_ms = match period {
        "today" => now
            .date_naive()
            .and_hms_opt(0, 0, 0)
            .unwrap()
            .and_utc()
            .timestamp_millis(),
        "this_week" => {
            let days_from_mon = i64::from(now.weekday().num_days_from_monday());
            (now.date_naive() - Duration::days(days_from_mon))
                .and_hms_opt(0, 0, 0)
                .unwrap()
                .and_utc()
                .timestamp_millis()
        }
        "this_month" => NaiveDate::from_ymd_opt(now.year(), now.month(), 1)
            .unwrap()
            .and_hms_opt(0, 0, 0)
            .unwrap()
            .and_utc()
            .timestamp_millis(),
        _ => 0,
    };

    let trades: Vec<&Mt5HistoryTrade> = data
        .history
        .iter()
        .filter(|h| {
            let sym_ok = sym_filter
                .as_deref()
                .is_none_or(|f| h.symbol.to_ascii_uppercase().contains(f));
            if !sym_ok {
                return false;
            }
            if cutoff_ms <= 0 {
                return true;
            }
            let ts = parse_any_ts_ms(&h.close_time);
            ts > 0 && ts >= cutoff_ms
        })
        .collect();

    if trades.is_empty() {
        let msg = format!("Không có lệnh đã đóng nào trong kỳ `{period}` ({}).", data.source);
        return ToolExecutionOutput {
            ui_output: json!({
                "kind": "account_journal",
                "period": period,
                "provider": data.provider,
                "source": data.source,
                "tradesCount": 0,
                "totalTrades": 0,
                "winRate": 0.0,
                "netProfit": 0.0,
                "totalPnl": 0.0,
                "includeJournal": include_journal,
                "stats": {
                    "totalTrades": 0,
                    "winTrades": 0,
                    "lossTrades": 0,
                    "winRate": 0.0,
                    "profitFactor": 0.0,
                    "totalPnl": 0.0,
                    "netProfit": 0.0,
                    "grossProfit": 0.0,
                    "grossLoss": 0.0,
                    "maxDrawdown": 0.0,
                    "avgWin": 0.0,
                    "avgLoss": 0.0,
                    "expectancy": 0.0,
                },
                "symbolBreakdown": [],
                "recentTrades": [],
                "summaryVi": msg,
            }),
            model_text: msg,
            is_error: false,
        };
    }

    let mut sym_idx_map: HashMap<String, usize> = HashMap::new();
    let mut flat = Vec::with_capacity(trades.len() * OVERVIEW_TRADE_STRIDE);
    for (idx, t) in trades.iter().enumerate() {
        let next_idx = sym_idx_map.len();
        let s_idx = *sym_idx_map.entry(t.symbol.clone()).or_insert(next_idx);
        let open_ms = t
            .open_time
            .as_deref()
            .map(parse_any_ts_ms)
            .unwrap_or(0) as f64;
        let close_ms = parse_any_ts_ms(&t.close_time) as f64;
        let is_buy = if t.side.eq_ignore_ascii_case("BUY") { 1.0 } else { 0.0 };
        flat.extend_from_slice(&[
            t.ticket as f64,
            open_ms,
            close_ms,
            t.profit,
            t.swap,
            t.commission,
            t.volume,
            t.open_price,
            t.close_price,
            t.sl.unwrap_or(0.0),
            t.tp.unwrap_or(0.0),
            is_buy,
            s_idx as f64,
            idx as f64,
        ]);
    }

    let ov = calculate_overview_packed(
        &flat,
        data.account.initial_balance.unwrap_or(data.account.balance),
        2.0,
        now.timestamp_millis() as f64,
        0.0,
        0.0,
    );

    let (wins, total, net_pnl, win_rate, pf) = match &ov {
        Ok(raw) => (
            raw.wins_count,
            raw.wins_count + raw.losses_count + raw.be_count,
            round_dec(raw.net_pnl, 2),
            round_dec(raw.win_rate_percent, 1),
            round_dec(raw.profit_factor, 2),
        ),
        Err(_) => {
            let net: f64 = trades.iter().map(|t| t.profit + t.swap + t.commission).sum();
            let w = trades
                .iter()
                .filter(|t| t.profit + t.swap + t.commission > 0.0)
                .count();
            let wr = (w as f64 / trades.len() as f64) * 100.0;
            (w, trades.len(), round_dec(net, 2), round_dec(wr, 1), 0.0)
        }
    };

    let mut gross_profit = 0.0;
    let mut gross_loss = 0.0;
    let mut loss_count = 0usize;
    let mut best_pnl = f64::NEG_INFINITY;
    let mut worst_pnl = f64::INFINITY;
    let mut by_sym: BTreeMap<String, (usize, usize, f64)> = BTreeMap::new();
    for t in &trades {
        let net = t.profit + t.swap + t.commission;
        let ent = by_sym.entry(t.symbol.clone()).or_insert((0, 0, 0.0));
        ent.0 += 1;
        ent.2 += net;
        if net > 0.0 {
            gross_profit += net;
            ent.1 += 1;
        } else if net < 0.0 {
            gross_loss += net.abs();
            loss_count += 1;
        }
        best_pnl = best_pnl.max(net);
        worst_pnl = worst_pnl.min(net);
    }
    let avg_win = if wins > 0 { round_dec(gross_profit / wins as f64, 2) } else { 0.0 };
    let avg_loss = if loss_count > 0 { round_dec(gross_loss / loss_count as f64, 2) } else { 0.0 };
    let expectancy = if total > 0 { round_dec(net_pnl / total as f64, 2) } else { 0.0 };
    let max_dd = ov
        .as_ref()
        .map(|o| round_dec(o.quant_metrics.max_drawdown_pct, 2))
        .unwrap_or(0.0);
    let sym_breakdown: Vec<Value> = by_sym
        .into_iter()
        .map(|(sym, (cnt, w, pnl))| {
            let wr = if cnt > 0 { round_dec((w as f64 / cnt as f64) * 100.0, 1) } else { 0.0 };
            json!({
                "symbol": sym,
                "trades": cnt,
                "count": cnt,
                "winRate": wr,
                "pnl": round_dec(pnl, 2),
                "netProfit": round_dec(pnl, 2),
            })
        })
        .collect();
    let recent_trades: Vec<Value> = trades
        .iter()
        .take(20)
        .map(|t| {
            let net = round_dec(t.profit + t.swap + t.commission, 2);
            let (_, _, _, pip_mult, _, _) = crate::market::pa_config::get_symbol_spec(&t.symbol);
            let diff = if t.side.eq_ignore_ascii_case("SELL") {
                t.open_price - t.close_price
            } else {
                t.close_price - t.open_price
            };
            let pips = if pip_mult > 0.0 && t.open_price > 0.0 && t.close_price > 0.0 {
                round_dec(diff * pip_mult, 1)
            } else {
                0.0
            };
            json!({
                "ticket": t.ticket,
                "symbol": t.symbol,
                "type": t.side,
                "volume": t.volume,
                "openPrice": t.open_price,
                "closePrice": t.close_price,
                "profit": net,
                "pips": pips,
                "openTime": t.open_time,
                "closeTime": t.close_time,
            })
        })
        .collect();

    let mut journal_md = String::new();
    if include_journal {
        let mut rows = vec![
            "| Time | Pair | Side | Lot | Price | Net PnL |".to_string(),
            "|---|---|---|---|---|---|".to_string(),
        ];
        for t in trades.iter().take(20) {
            let net = round_dec(t.profit + t.swap + t.commission, 2);
            rows.push(format!(
                "| {} | {} | {} | {:.2} | {} -> {} | {:+.2}$ |",
                t.close_time, t.symbol, t.side, t.volume, t.open_price, t.close_price, net
            ));
        }
        journal_md = format!("\n\n{}", rows.join("\n"));
    }

    let has_losing_trade = trades
        .iter()
        .any(|t| (t.profit + t.swap + t.commission) < 0.0);
    let diagnostics_ev = if include_diagnostics
        || (has_losing_trade && matches!(period, "today" | "this_week"))
    {
        Some(build_trade_diagnostic_evidence(
            state,
            &trades,
            sym_filter.as_deref(),
            cutoff_ms,
            data.provider,
        ))
    } else {
        None
    };

    let summary = format!(
        "Journal ({period} · {}): {total} lệnh | Thắng {wins} ({win_rate:.1}%) | PF={pf:.2} | Net={net_pnl:+.2} USD{journal_md}",
        data.source,
    );
    let model_text = match &diagnostics_ev {
        Some(ev) => format!("{summary}\n\n{}", format_diagnostic_evidence_md(ev)),
        None => summary.clone(),
    };
    let diagnostics_json = match &diagnostics_ev {
        Some(ev) => json!(ev),
        None => Value::Null,
    };

    ToolExecutionOutput {
        ui_output: json!({
            "kind": "account_journal",
            "period": period,
            "provider": data.provider,
            "source": data.source,
            "tradesCount": total,
            "totalTrades": total,
            "wins": wins,
            "winRate": win_rate,
            "profitFactor": pf,
            "netPnl": net_pnl,
            "netProfit": net_pnl,
            "totalPnl": net_pnl,
            "includeJournal": include_journal,
            "journalMarkdown": if journal_md.is_empty() { Value::Null } else { json!(journal_md.trim()) },
            "diagnostics": diagnostics_json,
            "stats": {
                "totalTrades": total,
                "winTrades": wins,
                "lossTrades": total.saturating_sub(wins),
                "winRate": win_rate,
                "profitFactor": pf,
                "totalPnl": net_pnl,
                "netProfit": net_pnl,
                "grossProfit": round_dec(gross_profit, 2),
                "grossLoss": round_dec(gross_loss, 2),
                "maxDrawdown": max_dd,
                "avgWin": avg_win,
                "avgLoss": avg_loss,
                "bestTrade": if best_pnl.is_finite() { json!(round_dec(best_pnl, 2)) } else { Value::Null },
                "worstTrade": if worst_pnl.is_finite() { json!(round_dec(worst_pnl, 2)) } else { Value::Null },
                "expectancy": expectancy,
            },
            "symbolBreakdown": sym_breakdown,
            "recentTrades": recent_trades,
            "trades": recent_trades,
            "summaryVi": summary,
        }),
        model_text,
        is_error: false,
    }
}

pub async fn run_propr_account(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let action = args["action"].as_str().unwrap_or("overview");
    let account_id = args["accountId"].as_str();
    let force_refresh = args["forceRefresh"].as_bool().unwrap_or(false);
    let sym_filter = args["symbolFilter"]
        .as_str()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_ascii_uppercase());

    let (creds_opt, _) = load_propr_credentials(state);
    let Some(creds) = creds_opt else {
        let msg = "Chưa cấu hình Propr API key. Mở Cài đặt → Propr để nhập API key.";
        return ToolExecutionOutput {
            ui_output: json!({ "kind": "propr_account", "configured": false, "error": msg }),
            model_text: msg.into(),
            is_error: true,
        };
    };

    let snap = match fetch_propr_snapshot(state, &creds, account_id, force_refresh).await {
        Ok(s) => s,
        Err(e) => {
            return ToolExecutionOutput {
                ui_output: json!({ "kind": "propr_account", "error": e.message }),
                model_text: format!("ERROR Propr API: {}", e.message),
                is_error: true,
            };
        }
    };

    let acc = &snap["selectedAccount"];
    let dm = &snap["dailyMetrics"];
    let dr = &snap["derivedRisk"];
    let env = snap["env"].as_str().unwrap_or("live");
    let selected_id = acc["accountId"].as_str().unwrap_or("");
    let equity = val_f64(&dr["equity"]).max(val_f64(&acc["balance"]));
    let bal = val_f64(&dm["startingBalance"])
        .max(val_f64(&dr["balance"]))
        .max(val_f64(&acc["balance"]));
    let daily_buf = val_f64(&dr["dailyBufferUsd"]);
    let max_dd_buf = val_f64(&dr["ddBufferUsd"]);

    let matches_sym = |v: &Value| -> bool {
        let Some(ref f) = sym_filter else { return true };
        let clean_f = f.trim_end_matches("USDC").trim_end_matches("USD");
        let asset = v["asset"].as_str().unwrap_or("").to_ascii_uppercase();
        let base = v["base"].as_str().unwrap_or("").to_ascii_uppercase();
        if clean_f == "XAU" && asset.contains("GOLD") {
            return true;
        }
        if clean_f == "XAG" && asset.contains("SILVER") {
            return true;
        }
        asset.contains(clean_f) || base.contains(clean_f)
    };

    let mut positions: Vec<Value> = snap["derivedPositions"]
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter(matches_sym)
        .collect();
    positions.truncate(20);

    let open_orders: Vec<Value> = snap["openOrders"]
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter(matches_sym)
        .map(|o| {
            json!({
                "orderId": o["orderId"],
                "asset": o["asset"],
                "side": o["side"],
                "positionSide": o["positionSide"],
                "type": o["type"],
                "status": o["status"],
                "quantity": val_f64(&o["quantity"]),
                "price": o.get("price").filter(|v| !v.is_null()).map(val_f64),
                "triggerPrice": o.get("triggerPrice").filter(|v| !v.is_null()).map(val_f64),
                "reduceOnly": o["reduceOnly"].as_bool().unwrap_or(false),
            })
        })
        .collect();

    let closed_filtered: Vec<Value> = snap["closedPositions"]
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter(matches_sym)
        .collect();
    let mut closed_wins = 0usize;
    let mut closed_losses = 0usize;
    let mut total_realized = 0.0_f64;
    let mut total_fees = 0.0_f64;
    let mut total_funding = 0.0_f64;
    for cp in &closed_filtered {
        let rpnl = val_f64(&cp["realizedPnl"]);
        total_realized += rpnl;
        total_fees += val_f64(&cp["cumulativeTradingFees"]).abs();
        total_funding += val_f64(&cp["cumulativeFunding"]);
        if rpnl > 0.001 {
            closed_wins += 1;
        } else if rpnl < -0.001 {
            closed_losses += 1;
        }
    }
    let closed_total = closed_filtered.len();
    let closed_wr = if closed_total > 0 {
        round_dec((closed_wins as f64 / closed_total as f64) * 100.0, 1)
    } else {
        0.0
    };
    let recent_closed: Vec<Value> = closed_filtered
        .iter()
        .take(15)
        .map(|cp| {
            json!({
                "positionId": cp["positionId"],
                "asset": cp["asset"],
                "side": cp["positionSide"],
                "leverage": val_f64(&cp["leverage"]).max(1.0),
                "quantity": val_f64(&cp["quantity"]).abs(),
                "entryPrice": val_f64(&cp["entryPrice"]),
                "realizedPnl": round_dec(val_f64(&cp["realizedPnl"]), 2),
                "fees": round_dec(val_f64(&cp["cumulativeTradingFees"]).abs(), 2),
                "closedAt": cp["closedAt"].as_str().or_else(|| cp["updatedAt"].as_str()),
            })
        })
        .collect();

    let mut trades: Vec<Value> = snap["trades"]
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter(matches_sym)
        .collect();
    trades.truncate(20);
    let recent_trades: Vec<Value> = trades
        .iter()
        .map(|t| {
            json!({
                "tradeId": t["tradeId"],
                "asset": t["asset"],
                "type": t["type"],
                "side": t["side"],
                "positionSide": t["positionSide"],
                "quantity": val_f64(&t["quantity"]),
                "price": val_f64(&t["price"]),
                "fee": round_dec(val_f64(&t["fee"]), 4),
                "realizedPnl": round_dec(val_f64(&t["realizedPnl"]), 2),
                "executedAt": t["executedAt"],
            })
        })
        .collect();

    let accounts_summary: Vec<Value> = snap["accounts"]
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .map(|a| {
            let aid = a["accountId"].as_str().unwrap_or("");
            json!({
                "accountId": aid,
                "kind": a["kind"],
                "status": a["status"],
                "label": a["label"],
                "phaseName": a["phaseName"],
                "balance": val_f64(&a["balance"]),
                "initialBalance": val_f64(&a["initialBalance"]),
                "drawdownType": a["drawdownType"],
                "maxDailyLossPercent": val_f64(&a["maxDailyLossPercent"]),
                "maxDrawdownPercent": val_f64(&a["maxDrawdownPercent"]),
                "profitTargetPercent": a.get("profitTargetPercent").cloned().unwrap_or(Value::Null),
                "profitSplitPercent": a.get("profitSplitPercent").cloned().unwrap_or(Value::Null),
                "selected": aid == selected_id,
            })
        })
        .collect();

    let acc_label = acc["label"]
        .as_str()
        .or_else(|| acc["accountId"].as_str())
        .unwrap_or("N/A");
    let phase = acc["phaseName"]
        .as_str()
        .or_else(|| acc["kind"].as_str())
        .or_else(|| acc["status"].as_str())
        .unwrap_or("N/A");
    let brief = format!(
        "Propr ({action} · {env}) {acc_label} [{phase}] | Equity=${equity:.2} | Balance=${bal:.2} | DailyBuf=${daily_buf:.2} | MaxDDBuf=${max_dd_buf:.2} | OpenPos={} | OpenOrd={} | Closed={closed_total} (WR={closed_wr:.1}%)",
        positions.len(),
        open_orders.len(),
    );

    ToolExecutionOutput {
        ui_output: json!({
            "kind": "propr_account",
            "action": action,
            "configured": true,
            "env": env,
            "accounts": accounts_summary,
            "selectedAccountId": acc["accountId"],
            "selectedAccount": acc,
            "dailyMetrics": dm,
            "risk": dr,
            "derivedRisk": dr,
            "positions": positions,
            "openOrders": open_orders,
            "tradeSummary": {
                "closedCount": closed_total,
                "wins": closed_wins,
                "losses": closed_losses,
                "winRate": closed_wr,
                "totalRealizedPnl": round_dec(total_realized, 2),
                "totalFees": round_dec(total_fees, 2),
                "totalFunding": round_dec(total_funding, 2),
            },
            "recentClosed": recent_closed,
            "recentTrades": recent_trades,
            "trades": trades,
            "leverageLimits": snap["leverageLimits"],
            "summaryVi": brief,
        }),
        model_text: brief,
        is_error: false,
    }
}

pub async fn run_trade_memory(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let action = args["action"].as_str().unwrap_or("lookup");
    let raw_sym = args["symbol"].as_str().unwrap_or("XAUUSD");
    let sym = resolve_symbol(raw_sym).unwrap_or_else(|| raw_sym.trim().to_ascii_uppercase());

    match action {
        "record_setup" => {
            let Some(direction) = args["direction"].as_str() else {
                let err = "record_setup cần direction, entryPrice, stopLoss, takeProfit.";
                return ToolExecutionOutput {
                    ui_output: json!({ "kind": "trade_memory_error", "error": err }),
                    model_text: err.into(),
                    is_error: true,
                };
            };
            let (Some(entry), Some(sl), Some(tp)) = (
                args["entryPrice"].as_f64(),
                args["stopLoss"].as_f64(),
                args["takeProfit"].as_f64(),
            ) else {
                let err = "record_setup cần entryPrice, stopLoss, takeProfit hợp lệ.";
                return ToolExecutionOutput {
                    ui_output: json!({ "kind": "trade_memory_error", "error": err }),
                    model_text: err.into(),
                    is_error: true,
                };
            };

            let tf = args["timeframe"].as_str().unwrap_or("m15").to_string();
            let dir = direction.to_ascii_uppercase();
            let pattern = args["pattern"].as_str().map(str::to_string);
            let setup_reason = args["setupReason"].as_str().map(str::to_string);
            let session = args["session"].as_str().map(str::to_string);
            let st = Arc::clone(state);
            let sym_c = sym.clone();
            let insert = TradeMemoryInsert {
                symbol: sym_c.clone(),
                timeframe: tf.clone(),
                direction: dir.clone(),
                entry_price: entry,
                stop_loss: sl,
                take_profit: tp,
                session: session.clone(),
                pattern: pattern.clone(),
                setup_reason: setup_reason.clone(),
            };

            let res = tokio::task::spawn_blocking(move || insert_trade_memory(&st.main_db, &insert))
                .await
                .map_err(|e| e.to_string())
                .and_then(|r| r);

            match res {
                Ok(saved) => {
                    let brief = format!(
                        "Đã lưu setup Trade Memory [{}]: {dir} {sym} {tf} Entry={entry} SL={sl} TP={tp}",
                        saved.id
                    );
                    ToolExecutionOutput {
                        ui_output: json!({
                            "kind": "trade_memory_recorded",
                            "id": saved.id,
                            "symbol": sym,
                            "direction": dir,
                            "timeframe": tf,
                            "entryPrice": entry,
                            "stopLoss": sl,
                            "takeProfit": tp,
                            "summaryVi": brief,
                        }),
                        model_text: brief,
                        is_error: false,
                    }
                }
                Err(e) => ToolExecutionOutput {
                    ui_output: json!({ "kind": "trade_memory_error", "error": e }),
                    model_text: format!("ERROR saving trade memory: {e}"),
                    is_error: true,
                },
            }
        }
        "pattern_probabilities" => {
            let sess = args["session"].as_str();
            let analytics = get_pattern_analytics(&sym, sess);
            let lines: Vec<String> = analytics
                .iter()
                .map(|p| {
                    format!(
                        "- [{}] {}: WinRate={}% | AvgRR=1:{} | Expectancy=+{:.2}R (N={})",
                        p.session, p.name, p.win_rate, p.avg_rr, p.expectancy, p.sample_count
                    )
                })
                .collect();
            let text = format!("Xác suất mẫu hình cho {sym}:\n{}", lines.join("\n"));
            ToolExecutionOutput {
                ui_output: json!({
                    "kind": "trade_memory_patterns",
                    "symbol": sym,
                    "patterns": analytics,
                    "summaryVi": text,
                }),
                model_text: text,
                is_error: false,
            }
        }
        "asset_profile" => {
            let profile = get_asset_profile(&sym);
            let brief = profile
                .as_ref()
                .map(|p| {
                    format!(
                        "{} ({}): ATR ~{} pips | Min SL buffer {} pips | Rule: {}",
                        p.symbol, p.name, p.typical_atr_pips, p.min_sl_buffer_pips, p.personality_rules
                    )
                })
                .unwrap_or_else(|| format!("Chưa có hồ sơ đặc tính riêng cho {sym}."));
            ToolExecutionOutput {
                ui_output: json!({
                    "kind": "trade_memory_profile",
                    "symbol": sym,
                    "profile": profile,
                    "summaryVi": brief,
                }),
                model_text: brief,
                is_error: false,
            }
        }
        "evaluate" => {
            let evaluated_rows = evaluate_pending_memories(state).await;
            let filtered: Vec<_> = evaluated_rows
                .iter()
                .filter(|m| m.symbol.eq_ignore_ascii_case(&sym))
                .cloned()
                .collect();
            let target = if filtered.is_empty() {
                &evaluated_rows
            } else {
                &filtered
            };
            let wins = target.iter().filter(|m| m.status == "TP_HIT").count();
            let losses = target.iter().filter(|m| m.status == "SL_HIT").count();
            let expired = target.iter().filter(|m| m.status == "EXPIRED").count();
            let total_eval = target.len();
            let scope_label = if filtered.is_empty() {
                "tất cả cặp".to_string()
            } else {
                sym.clone()
            };
            let text = format!(
                "Đã đối soát {total_eval} lệnh pending ({scope_label}): Wins={wins}, Losses={losses}, Expired={expired}."
            );
            ToolExecutionOutput {
                ui_output: json!({
                    "kind": "trade_memory_evaluated",
                    "symbol": sym,
                    "evaluated": total_eval,
                    "wins": wins,
                    "losses": losses,
                    "expired": expired,
                    "summaryVi": text,
                }),
                model_text: text,
                is_error: false,
            }
        }
        _ => {
            let st = Arc::clone(state);
            let sym_c = sym.clone();
            let rows = tokio::task::spawn_blocking(move || {
                list_trade_memories(&st.main_db, Some(&sym_c), None, 10)
            })
            .await
            .map_err(|e| e.to_string())
            .and_then(|r| r)
            .unwrap_or_default();
            let lines: Vec<String> = rows
                .iter()
                .map(|m| {
                    format!(
                        "- [{}] {} {} Entry={} SL={} TP={} {}",
                        m.status,
                        m.direction,
                        m.timeframe,
                        m.entry_price,
                        m.stop_loss,
                        m.take_profit,
                        m.lesson.as_deref().unwrap_or("")
                    )
                })
                .collect();
            let text = if lines.is_empty() {
                format!("Chưa có bản ghi Trade Memory cho {sym}.")
            } else {
                format!("Trade Memory ({sym}):\n{}", lines.join("\n"))
            };
            ToolExecutionOutput {
                ui_output: json!({
                    "kind": "trade_memory_lookup",
                    "symbol": sym,
                    "memories": rows,
                    "summaryVi": text,
                }),
                model_text: text,
                is_error: false,
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_propr_snapshot() -> Value {
        json!({
            "configured": true,
            "env": "live",
            "selectedAccount": {
                "accountId": "acc-1",
                "label": "Propr Live",
                "balance": "5000",
                "initialBalance": "5000",
                "currency": "USDC",
                "isolatedPositionMargin": "0",
                "crossPositionMargin": "0",
                "isolatedOrderMargin": "0",
                "crossOrderMargin": "0"
            },
            "dailyMetrics": { "startingBalance": "5000" },
            "derivedRisk": { "balance": "5000", "equity": "5000", "availableBalance": "5000" },
            "derivedPositions": [],
            "closedPositions": [
                {
                    "positionId": "pos-gold-1",
                    "asset": "xyz:GOLD",
                    "base": "GOLD",
                    "positionSide": "long",
                    "marginMode": "cross",
                    "leverage": "20",
                    "quantity": "0",
                    "entryPrice": "2600",
                    "markPrice": "2630",
                    "realizedPnl": "80.00",
                    "cumulativeTradingFees": "2.40",
                    "cumulativeFunding": "-0.50",
                    "closeReason": "tp",
                    "createdAt": "2026-12-10T08:00:00Z",
                    "closedAt": "2026-12-10T10:00:00Z"
                },
                {
                    "positionId": "pos-btc-2",
                    "asset": "BTC",
                    "base": "BTC",
                    "positionSide": "short",
                    "marginMode": "isolated",
                    "leverage": "10",
                    "quantity": "0.02",
                    "entryPrice": "95000",
                    "markPrice": "96000",
                    "realizedPnl": "-20.00",
                    "cumulativeTradingFees": null,
                    "createdAt": "2026-12-11T08:00:00Z",
                    "closedAt": "2026-12-11T09:00:00Z"
                }
            ],
            "trades": [
                {
                    "tradeId": "t-1",
                    "positionId": "pos-gold-1",
                    "asset": "xyz:GOLD",
                    "type": "open",
                    "side": "buy",
                    "positionSide": "long",
                    "quantity": "1.0",
                    "price": "2600",
                    "fee": "0.80",
                    "realizedPnl": "0",
                    "executedAt": "2026-12-10T08:00:00Z"
                },
                {
                    "tradeId": "t-2",
                    "positionId": "pos-gold-1",
                    "asset": "xyz:GOLD",
                    "type": "reduce",
                    "side": "sell",
                    "positionSide": "long",
                    "quantity": "0.5",
                    "price": "2620",
                    "fee": "0.80",
                    "realizedPnl": "10",
                    "executedAt": "2026-12-10T09:00:00Z"
                },
                {
                    "tradeId": "t-3",
                    "positionId": "pos-gold-1",
                    "asset": "xyz:GOLD",
                    "type": "close",
                    "side": "sell",
                    "positionSide": "long",
                    "quantity": "0.5",
                    "price": "2640",
                    "fee": "0.80",
                    "realizedPnl": "70",
                    "executedAt": "2026-12-10T10:00:00Z"
                },
                {
                    "tradeId": "t-4",
                    "positionId": "pos-btc-2",
                    "asset": "BTC",
                    "type": "open",
                    "side": "sell",
                    "positionSide": "short",
                    "quantity": "0.02",
                    "price": "95000",
                    "fee": "0.50",
                    "realizedPnl": "0",
                    "executedAt": "2026-12-11T08:00:00Z"
                },
                {
                    "tradeId": "t-5",
                    "positionId": "pos-btc-2",
                    "asset": "BTC",
                    "type": "close",
                    "side": "buy",
                    "positionSide": "short",
                    "quantity": "0.02",
                    "price": "96000",
                    "fee": "0.60",
                    "realizedPnl": "-20",
                    "executedAt": "2026-12-11T09:00:00Z"
                },
                {
                    "tradeId": "t-open-only",
                    "positionId": "pos-open-3",
                    "asset": "ETH",
                    "type": "open",
                    "side": "buy",
                    "positionSide": "long",
                    "quantity": "0.1",
                    "price": "3500",
                    "fee": "0.35",
                    "realizedPnl": "0",
                    "executedAt": "2026-12-12T08:00:00Z"
                }
            ]
        })
    }

    #[test]
    fn adapt_propr_counts_closed_positions_not_raw_fills() {
        let unified = adapt_propr_to_unified(&sample_propr_snapshot()).expect("unified account");
        assert_eq!(unified.history.len(), 2, "must count 2 closed positions, not 6 raw fills");

        // Sorted descending by close_time: BTC (Dec 11) before GOLD (Dec 10)
        let btc = &unified.history[0];
        assert_eq!(btc.symbol, "BTCUSD");
        assert_eq!(btc.side, "SELL");
        assert!((btc.volume - 0.02).abs() < 1e-9);
        assert!((btc.profit - (-20.0)).abs() < 1e-9);
        // cumulativeTradingFees is null -> falls back to sum of pos trade fees (0.50 + 0.60)
        assert!((btc.commission - (-1.10)).abs() < 1e-9);

        let gold = &unified.history[1];
        assert_eq!(gold.symbol, "XAUUSD");
        assert_eq!(gold.side, "BUY");
        assert!((gold.volume - 1.0).abs() < 1e-9);
        assert!((gold.open_price - 2600.0).abs() < 1e-9);
        assert!((gold.close_price - 2630.0).abs() < 1e-9);
        assert!((gold.profit - 80.0).abs() < 1e-9);
        assert!((gold.swap - (-0.50)).abs() < 1e-9);
        assert!((gold.commission - (-2.40)).abs() < 1e-9);
        assert_eq!(gold.ticket, hash_propr_id_to_number("pos-gold-1"));
    }

    #[test]
    fn adapt_propr_includes_uncovered_partial_reduce_but_skips_open_fill() {
        let mut snap = sample_propr_snapshot();
        snap["trades"].as_array_mut().unwrap().push(json!({
            "tradeId": "t-open-reduce",
            "positionId": "pos-open-3",
            "asset": "ETH",
            "type": "reduce",
            "side": "sell",
            "positionSide": "long",
            "quantity": "0.05",
            "price": "3600",
            "markPriceAtOrder": "3500",
            "fee": "0.20",
            "realizedPnl": "5.00",
            "liquidityType": "maker",
            "createdAt": "2026-12-12T08:00:00Z",
            "executedAt": "2026-12-12T10:00:00Z"
        }));

        let unified = adapt_propr_to_unified(&snap).expect("unified account");
        assert_eq!(unified.history.len(), 3);
        let eth = &unified.history[0];
        assert_eq!(eth.symbol, "ETHUSD");
        assert_eq!(eth.side, "BUY");
        assert!((eth.volume - 0.05).abs() < 1e-9);
        assert!((eth.open_price - 3500.0).abs() < 1e-9);
        assert!((eth.close_price - 3600.0).abs() < 1e-9);
        assert!((eth.profit - 5.0).abs() < 1e-9);
        assert!((eth.commission - (-0.20)).abs() < 1e-9);
        assert_eq!(eth.ticket, hash_propr_id_to_number("t-open-reduce"));
    }

    #[test]
    fn adapt_propr_empty_closed_positions_ignores_open_only_fills() {
        let snap = json!({
            "configured": true,
            "env": "live",
            "selectedAccount": { "accountId": "acc-1", "balance": "5000" },
            "closedPositions": [],
            "trades": [
                {
                    "tradeId": "t-open-only",
                    "positionId": "pos-open-1",
                    "asset": "xyz:GOLD",
                    "type": "open",
                    "side": "buy",
                    "quantity": "0.1",
                    "price": "2600",
                    "fee": "0.50",
                    "realizedPnl": "0",
                    "executedAt": "2026-12-12T08:00:00Z"
                }
            ]
        });

        let unified = adapt_propr_to_unified(&snap).expect("unified account");
        assert!(unified.history.is_empty());
    }

    #[test]
    fn hash_propr_id_is_deterministic_eight_digit_ticket() {
        let h1 = hash_propr_id_to_number("pos-gold-1");
        let h2 = hash_propr_id_to_number("pos-gold-1");
        assert_eq!(h1, h2);
        assert!((10_000_000..99_999_999).contains(&h1));
    }
}
