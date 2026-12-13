pub mod account;
pub mod market;

use crate::ai::context::extract_symbol_from_text;
use crate::ai::julia::{format_julia_brief, JuliaMarketStateInput, JuliaSmcContext};
use crate::ai::slash_commands::match_slash_command;
use crate::market::instruments::resolve_symbol;
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::sync::Arc;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolExecutionOutput {
    pub ui_output: Value,
    pub model_text: String,
    pub is_error: bool,
}

const SERVER_TOOL_NAMES: [&str; 13] = [
    "market_analyze",
    "market_smc",
    "market_playbook",
    "market_compare",
    "market_scan",
    "market_session",
    "market_calendar",
    "market_news",
    "account_size",
    "account_risk",
    "account_journal",
    "propr_account",
    "trade_memory",
];

fn fn_def(name: &str, description: &str, parameters: Value) -> Value {
    json!({
        "type": "function",
        "function": {
            "name": name,
            "description": description,
            "parameters": parameters,
        }
    })
}

pub fn server_tool_definitions() -> Vec<Value> {
    let tf_enum = json!(["m5", "m15", "m30", "h1", "h2", "h4", "d1"]);
    let source_enum = json!(["auto", "mt5", "propr"]);

    vec![
        fn_def(
            "market_analyze",
            "Analyze live price, ATR, Support/Resistance levels, session summary, or check if an active Buy/Sell plan hit Entry/TP/SL.",
            json!({
                "type": "object",
                "properties": {
                    "symbol": { "type": "string" },
                    "timeframe": { "type": "string", "enum": tf_enum },
                    "lookbackDays": { "type": "integer", "minimum": 1, "maximum": 90 },
                    "intent": { "type": "string", "enum": ["overview", "strategy", "levels", "position_eval"] },
                    "modules": { "type": "array", "items": { "type": "string", "enum": ["atr", "pivot_fib", "sr", "session", "orderflow", "price_action"] } },
                    "position": {
                        "type": "object",
                        "properties": {
                            "type": { "type": "string", "enum": ["buy", "sell"] },
                            "entryPrice": { "type": "number" },
                            "tp": { "type": "number" },
                            "sl": { "type": "number" },
                            "entryTime": { "type": "string" }
                        },
                        "required": ["type"]
                    }
                },
                "required": ["symbol"]
            }),
        ),
        fn_def(
            "market_smc",
            "ICT/SMC structure (FVG, OB, BOS/CHoCH, Liquidity, Premium/Discount), Top-Down multi-timeframe plan, or Desk Confluence score.",
            json!({
                "type": "object",
                "properties": {
                    "symbol": { "type": "string" },
                    "mode": { "type": "string", "enum": ["structure", "full", "score"] },
                    "timeframe": { "type": "string", "enum": tf_enum },
                    "htfTimeframe": { "type": "string", "enum": tf_enum },
                    "calendarScope": { "type": "string", "enum": ["week", "today", "tomorrow", "next_24h", "upcoming_high"] },
                    "lookbackDays": { "type": "integer", "minimum": 1, "maximum": 60 },
                    "swingLength": { "type": "integer", "minimum": 2, "maximum": 30 }
                },
                "required": ["symbol"]
            }),
        ),
        fn_def(
            "market_playbook",
            "Price Action Playbook 2026: evaluate setup + 3 execution models + 9-pt A+ scorecard, 100-trade backtest, live SQLite signals, or NY ORB+FVG.",
            json!({
                "type": "object",
                "properties": {
                    "symbol": { "type": "string" },
                    "mode": { "type": "string", "enum": ["evaluate", "backtest", "signals", "orb"] },
                    "timeframe": { "type": "string", "enum": tf_enum },
                    "htfTimeframe": { "type": "string", "enum": tf_enum },
                    "executionModel": { "type": "string", "enum": ["confirmation", "retest", "limit_ce"] },
                    "accountBalance": { "type": "number" },
                    "riskPercent": { "type": "number" }
                },
                "required": ["symbol"]
            }),
        ),
        fn_def(
            "market_compare",
            "Compare 2–6 symbols via performance returns and Pearson log-return correlation matrix.",
            json!({
                "type": "object",
                "properties": {
                    "symbols": { "type": "array", "items": { "type": "string" }, "minItems": 2, "maxItems": 6 },
                    "mode": { "type": "string", "enum": ["performance", "correlation", "both"] },
                    "timeframe": { "type": "string", "enum": tf_enum },
                    "lookbackDays": { "type": "integer", "minimum": 1, "maximum": 90 }
                },
                "required": ["symbols"]
            }),
        ),
        fn_def(
            "market_scan",
            "Parallel SMC & Killzone multi-pair radar scan returning qualified setups above minConfluence.",
            json!({
                "type": "object",
                "properties": {
                    "targets": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "symbol": { "type": "string" },
                                "timeframe": { "type": "string", "enum": tf_enum }
                            },
                            "required": ["symbol"]
                        },
                        "minItems": 1,
                        "maxItems": 10
                    },
                    "minConfluence": { "type": "number", "minimum": 0, "maximum": 100 },
                    "sessionCheck": { "type": "boolean" }
                },
                "required": ["targets"]
            }),
        ),
        fn_def(
            "market_session",
            "Active trading sessions (Asia/London/NY), ICT Killzones, Silver Bullet windows, and holiday/weekend status.",
            json!({
                "type": "object",
                "properties": {
                    "symbol": { "type": "string" },
                    "timeframe": { "type": "string", "enum": tf_enum }
                },
                "required": ["symbol"]
            }),
        ),
        fn_def(
            "market_calendar",
            "Economic calendar events filtered by scope, currency/symbol, and impact.",
            json!({
                "type": "object",
                "properties": {
                    "currencies": { "type": "array", "items": { "type": "string" } },
                    "minImpact": { "type": "string", "enum": ["high", "medium", "low", "holiday"] },
                    "symbol": { "type": "string" },
                    "scope": { "type": "string", "enum": ["week", "today", "tomorrow", "next_24h", "upcoming_high"] },
                    "limit": { "type": "integer", "minimum": 1, "maximum": 80 }
                }
            }),
        ),
        fn_def(
            "market_news",
            "Aggregate market news & macro commentary across research portals & Telegram channels.",
            json!({
                "type": "object",
                "properties": {
                    "partition": { "type": "string", "enum": ["all", "analysis", "hot_news"] },
                    "symbol": { "type": "string" },
                    "category": { "type": "string", "enum": ["all", "technical", "fundamental"] },
                    "sources": { "type": "array", "items": { "type": "string" } },
                    "keyword": { "type": "string" },
                    "maxAgeHours": { "type": "number" },
                    "limit": { "type": "integer", "minimum": 1, "maximum": 40 }
                }
            }),
        ),
        fn_def(
            "account_size",
            "Calculate optimal position lot size for one or multiple BUY/SELL scenarios from MT5, Propr, or custom equity.",
            json!({
                "type": "object",
                "properties": {
                    "symbol": { "type": "string" },
                    "entryPrice": { "type": "number" },
                    "slPrice": { "type": "number" },
                    "scenarios": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "label": { "type": "string" },
                                "entryPrice": { "type": "number" },
                                "slPrice": { "type": "number" },
                                "riskPercent": { "type": "number" },
                                "riskAmountUsd": { "type": "number" }
                            },
                            "required": ["entryPrice", "slPrice"]
                        }
                    },
                    "riskPercent": { "type": "number" },
                    "riskAmountUsd": { "type": "number" },
                    "accountBalance": { "type": "number" },
                    "source": { "type": "string", "enum": source_enum },
                    "accountId": { "type": "string" }
                },
                "required": ["symbol"]
            }),
        ),
        fn_def(
            "account_risk",
            "Inspect open account exposure, total lots, margin level, floating drawdown %, and symbol concentration.",
            json!({
                "type": "object",
                "properties": {
                    "symbolFilter": { "type": "string" },
                    "source": { "type": "string", "enum": source_enum },
                    "accountId": { "type": "string" }
                }
            }),
        ),
        fn_def(
            "account_journal",
            "Compute closed-trade performance metrics (Win Rate, Profit Factor, Net PnL) and optional Markdown trade journal.",
            json!({
                "type": "object",
                "properties": {
                    "period": { "type": "string", "enum": ["today", "this_week", "this_month", "all"] },
                    "symbolFilter": { "type": "string" },
                    "includeJournal": { "type": "boolean" },
                    "includeAudit": { "type": "boolean" },
                    "source": { "type": "string", "enum": source_enum },
                    "accountId": { "type": "string" }
                }
            }),
        ),
        fn_def(
            "propr_account",
            "Inspect Propr prop-firm Challenge/Funded account status, Daily Loss / Max DD buffer, open positions, trades, and leverage limits.",
            json!({
                "type": "object",
                "properties": {
                    "action": { "type": "string", "enum": ["overview", "positions", "trades", "leverage"] },
                    "accountId": { "type": "string" },
                    "symbolFilter": { "type": "string" },
                    "forceRefresh": { "type": "boolean" }
                }
            }),
        ),
        fn_def(
            "trade_memory",
            "Lookup historical trade memories & lessons, quantitative pattern probabilities, asset profiles, record new setup, or evaluate pending memories.",
            json!({
                "type": "object",
                "properties": {
                    "action": { "type": "string", "enum": ["lookup", "pattern_probabilities", "asset_profile", "record_setup", "evaluate"] },
                    "symbol": { "type": "string" },
                    "timeframe": { "type": "string" },
                    "direction": { "type": "string", "enum": ["BUY", "SELL"] },
                    "entryPrice": { "type": "number" },
                    "stopLoss": { "type": "number" },
                    "takeProfit": { "type": "number" },
                    "pattern": { "type": "string" },
                    "setupReason": { "type": "string" },
                    "session": { "type": "string" }
                },
                "required": ["action", "symbol"]
            }),
        ),
    ]
}

pub fn is_server_tool(name: &str) -> bool {
    SERVER_TOOL_NAMES.contains(&name)
}

pub async fn execute_server_tool(
    state: &Arc<AppState>,
    name: &str,
    args: Value,
) -> ToolExecutionOutput {
    match name {
        "market_analyze" => market::run_market_analyze(state, args).await,
        "market_smc" => market::run_market_smc(state, args).await,
        "market_playbook" => market::run_market_playbook(state, args).await,
        "market_compare" => market::run_market_compare(state, args).await,
        "market_scan" => market::run_market_scan(state, args).await,
        "market_session" => market::run_market_session(state, args).await,
        "market_calendar" => market::run_market_calendar(state, args).await,
        "market_news" => market::run_market_news(state, args).await,
        "account_size" => account::run_account_size(state, args).await,
        "account_risk" => account::run_account_risk(state, args).await,
        "account_journal" => account::run_account_journal(state, args).await,
        "propr_account" => account::run_propr_account(state, args).await,
        "trade_memory" => account::run_trade_memory(state, args).await,
        _ => ToolExecutionOutput {
            ui_output: json!({ "error": format!("Unknown server tool: {name}") }),
            model_text: format!("ERROR: unknown server tool `{name}`"),
            is_error: true,
        },
    }
}

pub async fn prefetch_slash_analysis_for_non_tools(
    state: &Arc<AppState>,
    user_text: &str,
    default_symbol: Option<&str>,
) -> Option<String> {
    let matched = match_slash_command(user_text)?;
    let sym = extract_symbol_from_text(user_text)
        .or_else(|| default_symbol.and_then(resolve_symbol))
        .unwrap_or_else(|| "XAUUSD".into());

    let out = match matched.id {
        "plan" => {
            execute_server_tool(state, "market_smc", json!({ "symbol": sym, "mode": "full" }))
                .await
        }
        "smc" => {
            execute_server_tool(state, "market_smc", json!({ "symbol": sym, "mode": "score" }))
                .await
        }
        "scan" => execute_server_tool(state, "market_scan", json!({})).await,
        "price" => {
            execute_server_tool(
                state,
                "market_analyze",
                json!({ "symbol": sym, "intent": "overview" }),
            )
            .await
        }
        "session" => execute_server_tool(state, "market_session", json!({ "symbol": sym })).await,
        "cal" => execute_server_tool(state, "market_calendar", json!({ "scope": "today" })).await,
        "news" => execute_server_tool(state, "market_news", json!({ "keyword": user_text })).await,
        "propr" => execute_server_tool(state, "propr_account", json!({ "action": "overview" })).await,
        "account" => execute_server_tool(state, "account_risk", json!({})).await,
        _ => return None,
    };
    if out.is_error || out.model_text.trim().is_empty() {
        None
    } else {
        let mut combined = format!("[PREFETCH {}]\n{}", matched.command, out.model_text);
        if matched.id == "plan" {
            let last_price = out.ui_output["currentPrice"]
                .as_f64()
                .or_else(|| out.ui_output["lastPrice"].as_f64())
                .unwrap_or(0.0);
            if last_price > 0.0 {
                let lower = out.model_text.to_ascii_lowercase();
                let is_bullish = lower.contains("bullish") || lower.contains("buy");
                let julia_input = JuliaMarketStateInput {
                    symbol: sym,
                    timeframe: "h1".into(),
                    stance: if is_bullish { "buy".into() } else { "sell".into() },
                    last_price,
                    confluence_score: None,
                    tier: None,
                    smc: Some(JuliaSmcContext {
                        bias: Some(if is_bullish { "bullish".into() } else { "bearish".into() }),
                        zone: None,
                        last_structure: None,
                        sweep: None,
                    }),
                    sessions: None,
                    macro_context: None,
                };
                if let Some(cached) = state.julia.get_cached(&julia_input).await {
                    let brief = format_julia_brief(&cached);
                    if !brief.is_empty() {
                        combined.push_str("\n\n");
                        combined.push_str(&brief);
                    }
                } else {
                    state.julia.trigger_background(julia_input);
                }
            }
        }
        Some(combined)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn server_tools_registry_has_13_tools_and_executes_size_and_memory() {
        let defs = server_tool_definitions();
        let names: Vec<&str> = defs
            .iter()
            .filter_map(|d| d["function"]["name"].as_str())
            .collect();
        assert_eq!(names.len(), 13);
        for req in [
            "market_analyze",
            "market_smc",
            "market_playbook",
            "market_compare",
            "market_scan",
            "market_session",
            "market_calendar",
            "market_news",
            "account_size",
            "account_risk",
            "account_journal",
            "propr_account",
            "trade_memory",
        ] {
            assert!(names.contains(&req), "missing tool {req}");
        }

        let drizzle_dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let tmp = std::env::temp_dir();
        let st = Arc::new(AppState::for_test(
            crate::db::main_db::MainDb::open_in_memory(&drizzle_dir).unwrap(),
            crate::db::candle_db::CandleDb::open_in_memory().unwrap(),
            tmp.clone(),
            tmp.clone(),
            tmp,
        ));

        let sz = execute_server_tool(
            &st,
            "account_size",
            json!({
                "symbol": "XAUUSD",
                "entryPrice": 2650.0,
                "slPrice": 2640.0,
                "riskPercent": 1.0,
                "accountBalance": 10000.0
            }),
        )
        .await;
        assert!(!sz.is_error);
        assert!(sz.ui_output["recommendedLot"].as_f64().is_some());
        assert!(sz.ui_output["targetRiskDollars"].as_f64().is_some());
        assert_eq!(sz.ui_output["direction"], "BUY");
        assert!(sz.ui_output["scenarios"][0]["recommendedLot"].as_f64().is_some());

        let risk = execute_server_tool(&st, "account_risk", json!({})).await;
        assert!(!risk.is_error);
        assert!(risk.ui_output["riskLevel"].as_str().is_some());
        assert!(risk.ui_output["accountSummary"]["equity"].as_f64().is_some());
        assert!(risk.ui_output["symbolBreakdown"].is_array());

        let journal = execute_server_tool(&st, "account_journal", json!({ "period": "all" })).await;
        assert!(!journal.is_error);
        assert!(journal.ui_output["stats"]["totalTrades"].as_u64().is_some());
        assert!(journal.ui_output["stats"]["winRate"].as_f64().is_some());

        let orb = execute_server_tool(&st, "market_playbook", json!({ "symbol": "XAUUSD", "mode": "orb" })).await;
        assert!(!orb.is_error);
        assert_eq!(orb.ui_output["mode"], "orb");
        assert!(orb.ui_output["liveState"]["phase"].as_str().is_some());

        let rec = execute_server_tool(
            &st,
            "trade_memory",
            json!({
                "action": "record_setup",
                "symbol": "XAUUSD",
                "direction": "BUY",
                "entryPrice": 2650.0,
                "stopLoss": 2640.0,
                "takeProfit": 2670.0
            }),
        )
        .await;
        assert!(!rec.is_error);
        assert_eq!(rec.ui_output["kind"], "trade_memory_recorded");

        let bad_sz = execute_server_tool(
            &st,
            "account_size",
            json!({ "symbol": "XAUUSD", "entryPrice": 2650.0, "slPrice": 2650.0 }),
        )
        .await;
        assert!(bad_sz.is_error, "entry == sl must fail validation");
    }
}
