use crate::ai::tools::ToolExecutionOutput;
use crate::db::orb_repo::get_orb_portfolio_snapshot;
use crate::db::signal_repo::{list_tracked_signals, ListTrackedSignalsFilter};
use crate::market::calendar::{build_desk_calendar, CalendarFilterParams};
use crate::market::instruments::{all_known_pairs, pair_info, resolve_symbol, round_dec};
use crate::market::interpret::{score_confluence, InterpretInput};
use crate::market::pa_config::{
    currencies_for_pair, default_htf_for, default_swing_length, desk_analyze_lookback,
    parse_exec_model,
};
use crate::market::playbook::{run_playbook_pipeline, PlaybookPipelineInput};
use crate::market::schedule::normalize_timeframe;
use crate::market::series_fetcher::{fetch_forex_series, FetchSeriesParams, ForexSeriesData};
use crate::market::session::build_desk_session;
use crate::state::AppState;
use charterm_core::correlation::{compute_correlation_matrix, CorrelationInput, SeriesInput};
use charterm_core::ict_smc::{analyze_ict_smc, IctBar, IctSmcOptions};
use charterm_core::price_action::ExecModel;
use charterm_core::support_resistance::{
    compute_local_atr, compute_support_resistance, SrBar, SrMethod, SrOptions,
};
use chrono::Utc;
use futures_util::stream::{self, StreamExt};
use serde_json::{json, Value};
use std::path::PathBuf;
use std::sync::Arc;
use tokio::process::Command;

fn to_ict_bars(series: &ForexSeriesData) -> Vec<IctBar> {
    series
        .bars
        .iter()
        .map(|b| IctBar {
            timestamp: b.timestamp as f64,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: Some(b.volume),
        })
        .collect()
}

fn to_sr_bars(series: &ForexSeriesData) -> Vec<SrBar> {
    series
        .bars
        .iter()
        .map(|b| SrBar {
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
        })
        .collect()
}

fn infer_smc_bias(res: &charterm_core::ict_smc::IctSmcResult) -> &'static str {
    if let Some(last) = res.structure.first() {
        return match last.direction {
            "bull" => "BULLISH",
            "bear" => "BEARISH",
            _ => "NEUTRAL",
        };
    }
    if let Some(ref pd) = res.premium_discount {
        if pd.zone == "discount" && pd.position < 0.4 {
            return "BULLISH";
        }
        if pd.zone == "premium" && pd.position > 0.6 {
            return "BEARISH";
        }
    }
    "NEUTRAL"
}

fn evaluate_position_against_bars(series: &ForexSeriesData, pos: &Value) -> Value {
    let side = pos["type"].as_str().unwrap_or("buy").to_ascii_lowercase();
    let entry = pos["entryPrice"].as_f64();
    let tp = pos["tp"].as_f64();
    let sl = pos["sl"].as_f64();

    let last_bar = series.bars.last();
    let window: Vec<_> = series.bars.iter().rev().take(48).collect();
    let mut entry_filled = entry.is_none();
    let mut status = "PENDING";
    let mut hit_price = last_bar.map(|b| b.close);

    for b in window.into_iter().rev() {
        if let Some(ep) = entry {
            if b.low <= ep && b.high >= ep {
                entry_filled = true;
            }
        }
        if entry_filled {
            if side == "sell" {
                if let Some(s) = sl {
                    if b.high >= s {
                        status = "SL_HIT";
                        hit_price = Some(s);
                        break;
                    }
                }
                if let Some(t) = tp {
                    if b.low <= t {
                        status = "TP_HIT";
                        hit_price = Some(t);
                        break;
                    }
                }
            } else {
                if let Some(s) = sl {
                    if b.low <= s {
                        status = "SL_HIT";
                        hit_price = Some(s);
                        break;
                    }
                }
                if let Some(t) = tp {
                    if b.high >= t {
                        status = "TP_HIT";
                        hit_price = Some(t);
                        break;
                    }
                }
            }
            if status == "PENDING" {
                status = "ENTRY_ACTIVE";
            }
        }
    }

    json!({
        "type": side,
        "entryPrice": entry,
        "tp": tp,
        "sl": sl,
        "status": status,
        "hitPrice": hit_price,
    })
}

pub async fn run_market_analyze(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let raw_sym = args["symbol"].as_str().unwrap_or("XAUUSD");
    let Some(symbol) = resolve_symbol(raw_sym) else {
        let msg = format!("Symbol `{raw_sym}` chưa được hỗ trợ.");
        return ToolExecutionOutput {
            ui_output: json!({ "error": msg }),
            model_text: msg,
            is_error: true,
        };
    };

    let intent = args["intent"].as_str().unwrap_or("overview");
    let default_tf = if intent == "position_eval" { "m15" } else { "h1" };
    let tf = normalize_timeframe(args["timeframe"].as_str().unwrap_or(default_tf));
    let lookback_days = args["lookbackDays"]
        .as_i64()
        .unwrap_or_else(|| desk_analyze_lookback(&tf))
        .clamp(1, 90);

    let series = match fetch_forex_series(
        &state.forex_cache,
        &state.candle_db,
        &state.gate_rest,
        FetchSeriesParams {
            symbol: symbol.clone(),
            timeframe: tf.clone(),
            lookback_days: Some(lookback_days),
            limit: Some(250),
            before_ts: None,
            source: None,
            bypass_cache: false,
        },
    )
    .await
    {
        Ok(s) => s,
        Err(e) => {
            return ToolExecutionOutput {
                ui_output: json!({ "error": e }),
                model_text: format!("ERROR: {e}"),
                is_error: true,
            };
        }
    };

    let info = pair_info(&symbol);
    let dec = info.decimals;
    let sr_bars = to_sr_bars(&series);
    let atr = round_dec(compute_local_atr(&sr_bars, 14), dec);
    let sr = compute_support_resistance(
        &sr_bars,
        &SrOptions {
            swing_length: default_swing_length(&tf),
            decimals: dec,
            max_levels: 3,
            cluster_pct: 0.0008,
            method: SrMethod::SwingCluster,
        },
    );
    let evaluated_pos = args
        .get("position")
        .filter(|p| p.is_object())
        .map(|p| evaluate_position_against_bars(&series, p));
    let session = build_desk_session(Some(&symbol), Utc::now());

    let res_levels = &sr.resistances;
    let sup_levels = &sr.supports;
    let pos_text = evaluated_pos
        .as_ref()
        .map(|ep| format!(" | Position={}", ep["status"].as_str().unwrap_or("N/A")))
        .unwrap_or_default();

    let brief = format!(
        "{symbol} {} last={:.dec$} chg={:+.2}% trend={} ATR(14)={atr:.dec$} | R={res_levels:?} | S={sup_levels:?}{pos_text}",
        tf.to_ascii_uppercase(),
        series.analysis.last,
        series.analysis.change_pct,
        series.analysis.trend,
        dec = dec as usize,
    );

    ToolExecutionOutput {
        ui_output: json!({
            "kind": "market_analyze",
            "symbol": symbol,
            "label": info.label,
            "timeframe": tf,
            "from": series.from,
            "to": series.to,
            "intent": intent,
            "analysis": series.analysis,
            "atr": { "period": 14, "value": atr },
            "levels": { "supports": sr.supports, "resistances": sr.resistances },
            "sessionSummary": session,
            "evaluatedPosition": evaluated_pos,
            "source": series.source,
            "cached": series.cached,
            "modelBrief": brief,
        }),
        model_text: brief,
        is_error: false,
    }
}

pub async fn run_market_smc(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let raw_sym = args["symbol"].as_str().unwrap_or("XAUUSD");
    let Some(symbol) = resolve_symbol(raw_sym) else {
        let msg = format!("Symbol `{raw_sym}` chưa được hỗ trợ.");
        return ToolExecutionOutput {
            ui_output: json!({ "error": msg }),
            model_text: msg,
            is_error: true,
        };
    };

    let mode = args["mode"].as_str().unwrap_or("structure");
    let default_tf = if mode == "structure" { "h1" } else { "m15" };
    let tf = normalize_timeframe(args["timeframe"].as_str().unwrap_or(default_tf));
    let htf_tf = args["htfTimeframe"]
        .as_str()
        .map(normalize_timeframe)
        .unwrap_or_else(|| default_htf_for(&tf).unwrap_or("h4").to_string());

    let lookback = args["lookbackDays"]
        .as_i64()
        .unwrap_or_else(|| desk_analyze_lookback(&tf))
        .clamp(1, 60);

    let (ltf_res, htf_res) = tokio::join!(
        fetch_forex_series(
            &state.forex_cache,
            &state.candle_db,
            &state.gate_rest,
            FetchSeriesParams {
                symbol: symbol.clone(),
                timeframe: tf.clone(),
                lookback_days: Some(lookback),
                limit: Some(250),
                before_ts: None,
                source: None,
                bypass_cache: false,
            }
        ),
        fetch_forex_series(
            &state.forex_cache,
            &state.candle_db,
            &state.gate_rest,
            FetchSeriesParams {
                symbol: symbol.clone(),
                timeframe: htf_tf.clone(),
                lookback_days: Some(desk_analyze_lookback(&htf_tf)),
                limit: Some(200),
                before_ts: None,
                source: None,
                bypass_cache: false,
            }
        )
    );

    let ltf_series = match ltf_res {
        Ok(s) => s,
        Err(e) => {
            return ToolExecutionOutput {
                ui_output: json!({ "error": e }),
                model_text: format!("ERROR: {e}"),
                is_error: true,
            };
        }
    };

    let dec = pair_info(&symbol).decimals;
    let ltf_ict = to_ict_bars(&ltf_series);
    let smc = analyze_ict_smc(
        &ltf_ict,
        &IctSmcOptions {
            swing_length: args["swingLength"]
                .as_u64()
                .map(|v| v as usize)
                .unwrap_or_else(|| default_swing_length(&tf)),
            decimals: dec,
            ..Default::default()
        },
    );

    let htf_smc = htf_res.ok().map(|hs| {
        let h_ict = to_ict_bars(&hs);
        analyze_ict_smc(
            &h_ict,
            &IctSmcOptions {
                swing_length: default_swing_length(&htf_tf),
                decimals: dec,
                ..Default::default()
            },
        )
    });

    let ltf_bias = infer_smc_bias(&smc);
    let htf_bias = htf_smc.as_ref().map(infer_smc_bias).unwrap_or("NEUTRAL");

    let mut score_json = Value::Null;
    if mode == "score" || mode == "full" {
        let pre = score_confluence(&InterpretInput {
            symbol: Some(symbol.clone()),
            timeframe: Some(tf.clone()),
            last: Some(ltf_series.analysis.last),
            decimals: Some(dec),
            change_pct: Some(ltf_series.analysis.change_pct),
            trend: Some(ltf_series.analysis.trend.clone()),
            locale: Some("vi".into()),
            bars: Some(json!(ltf_series.bars.len())),
            indicators: None,
            smc: Some(serde_json::to_value(&smc).unwrap_or(Value::Null)),
            sessions: Some(serde_json::to_value(build_desk_session(Some(&symbol), Utc::now())).unwrap_or(Value::Null)),
            calendar: None,
            correlations: None,
        });
        score_json = serde_json::to_value(&pre).unwrap_or(Value::Null);
    }

    let cal_line = if mode == "full" {
        let currs = currencies_for_pair(&symbol);
        let scope = args["calendarScope"].as_str().unwrap_or("today");
        build_desk_calendar(
            &state.http,
            &state.forex_cache,
            &state.calendar_stale,
            &state.calendar_endpoints,
            CalendarFilterParams {
                scope: Some(scope),
                currencies: &currs,
                min_impact: Some("medium"),
                limit: Some(6),
                preferred_source: None,
                bypass_cache: false,
                week_offset: 0,
            },
        )
        .await
        .ok()
        .map(|c| format!(" | Calendar({scope}): {} events ({} high)", c.events.len(), c.high_impact_count))
        .unwrap_or_default()
    } else {
        String::new()
    };

    let pd_str = smc
        .premium_discount
        .as_ref()
        .map(|p| format!("{} ({:.0}%)", p.zone, p.position * 100.0))
        .unwrap_or_else(|| "neutral".into());
    let brief = format!(
        "SMC {symbol} ({mode}) | HTF {htf_tf}={htf_bias} · LTF {tf}={ltf_bias} | P/D={pd_str} | FVG={} OB={} Liq={}{cal_line}",
        smc.fvg.len(),
        smc.order_blocks.len(),
        smc.liquidity.len(),
    );

    ToolExecutionOutput {
        ui_output: json!({
            "kind": "market_smc",
            "mode": mode,
            "symbol": symbol,
            "timeframe": tf,
            "htfTimeframe": htf_tf,
            "last": ltf_series.analysis.last,
            "ltfBias": ltf_bias,
            "htfBias": htf_bias,
            "smc": smc,
            "score": score_json,
            "modelBrief": brief,
        }),
        model_text: brief,
        is_error: false,
    }
}

pub async fn run_market_playbook(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let raw_sym = args["symbol"].as_str().unwrap_or("XAUUSD");
    let symbol = resolve_symbol(raw_sym).unwrap_or_else(|| raw_sym.trim().to_ascii_uppercase());
    let mode = args["mode"].as_str().unwrap_or("evaluate");
    let tf = normalize_timeframe(args["timeframe"].as_str().unwrap_or("m5"));
    let htf_tf = normalize_timeframe(args["htfTimeframe"].as_str().unwrap_or("h4"));
    let exec_model = parse_exec_model(args["executionModel"].as_str(), ExecModel::LimitCe);
    let balance = args["accountBalance"].as_f64().unwrap_or(10_000.0);
    let risk_pct = args["riskPercent"].as_f64().unwrap_or(0.5);

    if mode == "signals" {
        let st = Arc::clone(state);
        let sym_c = symbol.clone();
        let tf_c = tf.clone();
        let res = tokio::task::spawn_blocking(move || {
            list_tracked_signals(
                &st.main_db,
                &ListTrackedSignalsFilter {
                    symbol: Some(sym_c),
                    symbols: Vec::new(),
                    timeframe: if args["timeframe"].is_null() {
                        None
                    } else {
                        Some(tf_c)
                    },
                    setup: None,
                    execution_model: None,
                    source: Some("live".into()),
                    status_group: None,
                    status: None,
                    limit: Some(15),
                },
            )
        })
        .await
        .map_err(|e| e.to_string())
        .and_then(|r| r);

        return match res {
            Ok(out) => {
                let text = format!(
                    "Playbook Live Signals ({symbol}): {} total (open={}, win={}, loss={}, winRate={:.1}%)",
                    out.signals.len(),
                    out.stats.open_count,
                    out.stats.win_trades,
                    out.stats.loss_trades,
                    out.stats.win_rate_pct
                );
                ToolExecutionOutput {
                    ui_output: json!({
                        "kind": "market_playbook_signals",
                        "symbol": symbol,
                        "stats": out.stats,
                        "signals": out.signals,
                        "modelBrief": text,
                    }),
                    model_text: text,
                    is_error: false,
                }
            }
            Err(e) => ToolExecutionOutput {
                ui_output: json!({ "error": e }),
                model_text: format!("ERROR: {e}"),
                is_error: true,
            },
        };
    }

    if mode == "orb" {
        let st = Arc::clone(state);
        let sym_c = symbol.clone();
        let res = tokio::task::spawn_blocking(move || {
            get_orb_portfolio_snapshot(&st.main_db, Some(&sym_c), balance)
        })
        .await
        .map_err(|e| e.to_string())
        .and_then(|r| r);

        return match res {
            Ok((sigs, stats)) => {
                let text = format!(
                    "ORB+FVG ({symbol}): {} tín hiệu | WinRate={:.1}% | NetPnL={:+.2}$",
                    sigs.len(),
                    stats.win_rate_pct,
                    stats.net_pnl_usd
                );
                ToolExecutionOutput {
                    ui_output: json!({
                        "kind": "market_playbook_orb",
                        "symbol": symbol,
                        "signals": sigs,
                        "stats": stats,
                        "modelBrief": text,
                    }),
                    model_text: text,
                    is_error: false,
                }
            }
            Err(e) => ToolExecutionOutput {
                ui_output: json!({ "error": e }),
                model_text: format!("ERROR: {e}"),
                is_error: true,
            },
        };
    }

    let include_backtest = mode == "backtest";
    let (ltf_res, htf_res) = tokio::join!(
        fetch_forex_series(
            &state.forex_cache,
            &state.candle_db,
            &state.gate_rest,
            FetchSeriesParams {
                symbol: symbol.clone(),
                timeframe: tf.clone(),
                lookback_days: Some(if include_backtest { 30 } else { 5 }),
                limit: Some(if include_backtest { 1200 } else { 300 }),
                before_ts: None,
                source: None,
                bypass_cache: false,
            }
        ),
        fetch_forex_series(
            &state.forex_cache,
            &state.candle_db,
            &state.gate_rest,
            FetchSeriesParams {
                symbol: symbol.clone(),
                timeframe: htf_tf.clone(),
                lookback_days: Some(90),
                limit: Some(300),
                before_ts: None,
                source: None,
                bypass_cache: false,
            }
        )
    );

    let (Ok(ltf), Ok(htf)) = (ltf_res, htf_res) else {
        let msg = format!("Thiếu dữ liệu nến để chạy Playbook cho {symbol}.");
        return ToolExecutionOutput {
            ui_output: json!({ "error": msg }),
            model_text: msg,
            is_error: true,
        };
    };

    let report = tokio::task::spawn_blocking(move || {
        run_playbook_pipeline(PlaybookPipelineInput {
            symbol: symbol.clone(),
            timeframe: tf.clone(),
            htf_timeframe: htf_tf,
            backtest_ltf_bars: if include_backtest {
                ltf.bars.clone()
            } else {
                Vec::new()
            },
            backtest_htf_bars: if include_backtest {
                htf.bars.clone()
            } else {
                Vec::new()
            },
            ltf_bars: ltf.bars,
            htf_bars: htf.bars,
            include_backtest,
            execution_model: exec_model,
            account_balance: balance,
            risk_percent: risk_pct,
            calendar_events: Vec::new(),
            now_ms: Utc::now().timestamp_millis(),
        })
    })
    .await
    .map_err(|e| e.to_string());
    let report = match report {
        Ok(r) => r,
        Err(e) => {
            return ToolExecutionOutput {
                ui_output: json!({ "error": e }),
                model_text: format!("ERROR: {e}"),
                is_error: true,
            };
        }
    };

    let symbol_label = report.symbol.clone();
    let tf_label = report.timeframe.clone();
    let brief = if include_backtest {
        format!(
            "Playbook Backtest {symbol_label} {tf_label}: {} lệnh | WinRate={:.1}% | PF={:.2} | NetR={:+.2}R",
            report.backtest.total_trades,
            report.backtest.win_rate,
            report.backtest.profit_factor,
            report.backtest.total_pnl_r,
        )
    } else {
        format!(
            "Playbook 2026 {symbol_label} {tf_label}: {} (grade {}) | Entry={} SL={} TP1={}",
            report.signal.stance,
            report.signal.scorecard.grade,
            report.signal.entry_price,
            report.signal.stop_loss,
            report.signal.take_profit1,
        )
    };

    ToolExecutionOutput {
        ui_output: json!({
            "kind": "market_playbook",
            "mode": mode,
            "report": report,
            "modelBrief": brief,
        }),
        model_text: brief,
        is_error: false,
    }
}

pub async fn run_market_compare(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let raw_syms: Vec<String> = args["symbols"]
        .as_array()
        .map(|a| a.iter().filter_map(|v| v.as_str().and_then(resolve_symbol)).collect())
        .unwrap_or_default();
    if raw_syms.len() < 2 {
        let msg = "Cần 2–6 symbol hợp lệ để so sánh/tương quan.";
        return ToolExecutionOutput {
            ui_output: json!({ "error": msg }),
            model_text: msg.into(),
            is_error: true,
        };
    }

    let tf = normalize_timeframe(args["timeframe"].as_str().unwrap_or("h1"));
    let mode = args["mode"].as_str().unwrap_or(if raw_syms.len() > 4 { "correlation" } else { "both" });
    let lookback = args["lookbackDays"]
        .as_i64()
        .unwrap_or(if mode == "performance" { 14 } else { 30 })
        .clamp(2, 90);

    let mut fetched = Vec::new();
    for sym in raw_syms.iter().take(6) {
        if let Ok(s) = fetch_forex_series(
            &state.forex_cache,
            &state.candle_db,
            &state.gate_rest,
            FetchSeriesParams {
                symbol: sym.clone(),
                timeframe: tf.clone(),
                lookback_days: Some(lookback),
                limit: Some(500),
                before_ts: None,
                source: None,
                bypass_cache: false,
            },
        )
        .await
        {
            fetched.push(s);
        }
    }

    if fetched.len() < 2 {
        let msg = "Không đủ series hợp lệ (>= 2) để tính tương quan.";
        return ToolExecutionOutput {
            ui_output: json!({ "error": msg }),
            model_text: msg.into(),
            is_error: true,
        };
    }

    let corr = compute_correlation_matrix(&CorrelationInput {
        tolerance_ms: 60_000.0,
        series: fetched
            .iter()
            .map(|s| SeriesInput {
                symbol: s.symbol.clone(),
                timestamps: s.bars.iter().map(|b| b.timestamp as f64).collect(),
                closes: s.bars.iter().map(|b| b.close).collect(),
            })
            .collect(),
    });

    let perf: Vec<Value> = fetched
        .iter()
        .map(|s| {
            json!({
                "symbol": s.symbol,
                "last": s.analysis.last,
                "changePct": s.analysis.change_pct,
                "trend": s.analysis.trend,
            })
        })
        .collect();

    let perf_str = fetched
        .iter()
        .map(|s| format!("{}: {:.2}% ({})", s.symbol, s.analysis.change_pct, s.analysis.trend))
        .collect::<Vec<_>>()
        .join(" · ");
    let brief = format!("Compare ({mode} · {tf}): {perf_str}");

    ToolExecutionOutput {
        ui_output: json!({
            "kind": "market_compare",
            "mode": mode,
            "timeframe": tf,
            "performance": perf,
            "correlation": corr,
            "modelBrief": brief,
        }),
        model_text: brief,
        is_error: false,
    }
}

pub async fn run_market_scan(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let min_confluence = args["minConfluence"].as_f64().unwrap_or(60.0);
    let session_check = args["sessionCheck"].as_bool().unwrap_or(true);
    let targets: Vec<(String, String)> = args["targets"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(|t| {
                    let sym = t["symbol"].as_str().and_then(resolve_symbol)?;
                    let tf = normalize_timeframe(t["timeframe"].as_str().unwrap_or("m15"));
                    Some((sym, tf))
                })
                .take(10)
                .collect()
        })
        .unwrap_or_else(|| {
            all_known_pairs()
                .iter()
                .take(6)
                .map(|p| (p.symbol.to_string(), "m15".to_string()))
                .collect()
        });

    let st = Arc::clone(state);
    let results: Vec<(String, String, ToolExecutionOutput)> = stream::iter(targets)
        .map(|(sym, tf)| {
            let st_inner = Arc::clone(&st);
            async move {
                let smc = run_market_smc(
                    &st_inner,
                    json!({ "symbol": sym, "timeframe": tf, "mode": "score" }),
                )
                .await;
                (sym, tf, smc)
            }
        })
        .buffer_unordered(6)
        .collect()
        .await;

    let active_kz = if session_check {
        build_desk_session(None, Utc::now())
            .killzones
            .first()
            .map(|k| k.label.to_string())
    } else {
        None
    };

    let mut top_setups = Vec::new();
    let mut discarded = Vec::new();
    for (sym, tf, res) in &results {
        if res.is_error {
            discarded.push(json!({ "symbol": sym, "timeframe": tf, "confluenceScore": 0, "reason": res.model_text }));
            continue;
        }
        let score = res.ui_output["score"]["scorePct"].as_f64().unwrap_or(50.0);
        if score >= min_confluence {
            top_setups.push(json!({
                "symbol": sym,
                "timeframe": tf,
                "bias": res.ui_output["ltfBias"],
                "confluenceScore": score,
                "last": res.ui_output["last"],
                "activeKillzone": active_kz,
                "notes": res.model_text,
            }));
        } else {
            discarded.push(json!({
                "symbol": sym,
                "timeframe": tf,
                "confluenceScore": score,
                "reason": "Below minConfluence",
            }));
        }
    }

    let text = format!(
        "Batch Scan: {} pairs scanned, {} qualified (min={min_confluence}). {}",
        results.len(),
        top_setups.len(),
        top_setups
            .iter()
            .map(|s| format!(
                "{} {} {:.0}",
                s["symbol"].as_str().unwrap_or(""),
                s["bias"].as_str().unwrap_or(""),
                s["confluenceScore"].as_f64().unwrap_or(0.0)
            ))
            .collect::<Vec<_>>()
            .join(" | ")
    );

    ToolExecutionOutput {
        ui_output: json!({
            "kind": "batch_scan_workflow",
            "scannedCount": results.len(),
            "qualifiedCount": top_setups.len(),
            "topSetups": top_setups,
            "discarded": discarded,
            "modelBrief": text,
        }),
        model_text: text,
        is_error: false,
    }
}

pub async fn run_market_session(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let raw_sym = args["symbol"].as_str().unwrap_or("XAUUSD");
    let symbol = resolve_symbol(raw_sym).unwrap_or_else(|| "XAUUSD".into());
    let tf = normalize_timeframe(args["timeframe"].as_str().unwrap_or("m15"));
    let sess = build_desk_session(Some(&symbol), Utc::now());
    let _ = &state.forex_cache;
    let active_s: Vec<&str> = sess.sessions.iter().map(|s| s.label).collect();
    let active_k: Vec<&str> = sess.killzones.iter().map(|k| k.label).collect();
    let active_sb: Vec<&str> = sess
        .silver_bullets
        .iter()
        .filter(|b| b.active)
        .map(|b| b.label)
        .collect();
    let brief = format!(
        "{symbol} {} | status={} | sessions=[{}] | killzones=[{}] | silverBullets=[{}]",
        tf.to_ascii_uppercase(),
        sess.market_status,
        active_s.join(","),
        active_k.join(","),
        active_sb.join(","),
    );
    ToolExecutionOutput {
        ui_output: json!({
            "kind": "market_session",
            "symbol": symbol,
            "timeframe": tf,
            "session": sess,
            "modelBrief": brief,
        }),
        model_text: brief,
        is_error: false,
    }
}

pub async fn run_market_calendar(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let scope = args["scope"].as_str().or(Some("today"));
    let min_impact = args["minImpact"].as_str().or(Some("medium"));
    let limit = args["limit"].as_u64().map(|n| n as usize).or(Some(30));
    let mut currencies: Vec<String> = args["currencies"]
        .as_array()
        .map(|a| {
            a.iter()
                .filter_map(|v| v.as_str().map(|s| s.trim().to_ascii_uppercase()))
                .collect()
        })
        .unwrap_or_default();
    if currencies.is_empty() {
        if let Some(sym) = args["symbol"].as_str().and_then(resolve_symbol) {
            currencies = currencies_for_pair(&sym);
        }
    }

    match build_desk_calendar(
        &state.http,
        &state.forex_cache,
        &state.calendar_stale,
        &state.calendar_endpoints,
        CalendarFilterParams {
            scope,
            currencies: &currencies,
            min_impact,
            limit,
            preferred_source: None,
            bypass_cache: false,
            week_offset: 0,
        },
    )
    .await
    {
        Ok(cal) => {
            let top_lines: Vec<String> = cal
                .events
                .iter()
                .take(8)
                .map(|e| format!("[{} {}] {} ({})", e.impact, e.currency, e.title, e.at))
                .collect();
            let brief = if top_lines.is_empty() {
                format!("Calendar ({}): không có sự kiện phù hợp.", cal.scope)
            } else {
                format!(
                    "Calendar ({}, high={}):\n{}",
                    cal.scope,
                    cal.high_impact_count,
                    top_lines.join("\n")
                )
            };
            ToolExecutionOutput {
                ui_output: json!({
                    "kind": "market_calendar",
                    "calendar": cal,
                    "modelBrief": brief,
                }),
                model_text: brief,
                is_error: false,
            }
        }
        Err(e) => ToolExecutionOutput {
            ui_output: json!({ "kind": "market_calendar", "error": e }),
            model_text: format!("Calendar unavailable: {e}"),
            is_error: false,
        },
    }
}

fn find_charterm_news_binary() -> Option<PathBuf> {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            for cand in [
                dir.join("charterm_news"),
                dir.join("target/release/charterm_news"),
                dir.join("target/debug/charterm_news"),
                dir.join("../charterm_news"),
            ] {
                if cand.is_file() {
                    return Some(cand);
                }
            }
        }
    }
    if let Ok(path_var) = std::env::var("PATH") {
        for p in std::env::split_paths(&path_var) {
            let cand = p.join("charterm_news");
            if cand.is_file() {
                return Some(cand);
            }
        }
    }
    None
}

pub async fn run_market_news(_state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let partition = args["partition"].as_str().unwrap_or("all");
    let category = args["category"].as_str().unwrap_or("all");
    let max_age_hours = args["maxAgeHours"].as_f64().unwrap_or(48.0);
    let limit = args["limit"].as_u64().unwrap_or(20).clamp(1, 40);

    let Some(bin) = find_charterm_news_binary() else {
        let msg = "Chưa tìm thấy binary charterm_news trong runtime hiện tại (0 articles).";
        return ToolExecutionOutput {
            ui_output: json!({
                "kind": "forex_web_analysis",
                "partitionFilter": partition,
                "totalArticles": 0,
                "articles": [],
                "modelBrief": msg,
            }),
            model_text: msg.into(),
            is_error: false,
        };
    };

    let mut cmd = Command::new(bin);
    cmd.kill_on_drop(true);
    cmd.arg("--partition")
        .arg(partition)
        .arg("--category")
        .arg(category)
        .arg("--max-age-hours")
        .arg(format!("{max_age_hours}"))
        .arg("--limit")
        .arg(format!("{limit}"));
    if let Some(sym) = args["symbol"].as_str().filter(|s| !s.trim().is_empty()) {
        cmd.arg("--symbol").arg(sym.trim());
    }
    if let Some(kw) = args["keyword"].as_str().filter(|s| !s.trim().is_empty()) {
        cmd.arg("--keyword").arg(kw.trim());
    }
    if let Some(srcs) = args["sources"].as_array() {
        let joined: Vec<&str> = srcs.iter().filter_map(|v| v.as_str()).collect();
        if !joined.is_empty() {
            cmd.arg("--sources").arg(joined.join(","));
        }
    }

    let out_res = tokio::time::timeout(std::time::Duration::from_secs(12), cmd.output()).await;
    let Ok(Ok(out)) = out_res else {
        let msg = "charterm_news timeout or failed.";
        return ToolExecutionOutput {
            ui_output: json!({
                "kind": "forex_web_analysis",
                "totalArticles": 0,
                "articles": [],
                "modelBrief": msg,
            }),
            model_text: msg.into(),
            is_error: false,
        };
    };

    let parsed: Value = serde_json::from_slice(&out.stdout).unwrap_or_else(|_| json!({}));
    let articles = parsed["articles"].as_array().cloned().unwrap_or_default();
    let lines: Vec<String> = articles
        .iter()
        .take(10)
        .map(|a| {
            format!(
                "- [{}] {} ({})",
                a["sourceName"].as_str().unwrap_or(a["source"].as_str().unwrap_or("news")),
                a["title"].as_str().unwrap_or(""),
                a["publishedAt"].as_str().unwrap_or("")
            )
        })
        .collect();
    let brief = if lines.is_empty() {
        format!("News ({partition}): không tìm thấy tin phù hợp.")
    } else {
        format!("News ({partition}, {} bài):\n{}", articles.len(), lines.join("\n"))
    };

    let mut ui = parsed;
    if let Some(obj) = ui.as_object_mut() {
        obj.entry("kind").or_insert(json!("forex_web_analysis"));
        obj.insert("modelBrief".into(), json!(brief));
    }

    ToolExecutionOutput {
        ui_output: ui,
        model_text: brief,
        is_error: false,
    }
}
