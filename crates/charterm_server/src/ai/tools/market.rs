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
use crate::market::series_fetcher::{
    fetch_forex_series_for_state, FetchSeriesParams, ForexSeriesData,
};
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
use std::sync::Arc;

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

    let series = match fetch_forex_series_for_state(
        state,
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

    let chart_bars: Vec<Value> = series
        .bars
        .iter()
        .rev()
        .take(60)
        .collect::<Vec<_>>()
        .into_iter()
        .rev()
        .map(|b| {
            let t = chrono::DateTime::from_timestamp_millis(b.timestamp)
                .map(|dt| dt.format("%Y-%m-%d %H:%M").to_string())
                .unwrap_or_else(|| b.timestamp.to_string());
            json!({
                "t": t,
                "open": round_dec(b.open, dec),
                "high": round_dec(b.high, dec),
                "low": round_dec(b.low, dec),
                "close": round_dec(b.close, dec),
                "isUp": b.close >= b.open,
            })
        })
        .collect();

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
            "chart": {
                "kind": "candle",
                "id": format!("candle-{symbol}-{tf}"),
                "title": format!("{symbol} ({})", tf.to_ascii_uppercase()),
                "description": brief,
                "data": chart_bars,
            },
            "snapshot": {
                "kind": "forex_snapshot",
                "symbol": symbol,
                "label": info.label,
                "timeframe": tf,
                "from": series.from,
                "to": series.to,
                "bars": series.bars.len(),
                "last": series.analysis.last,
                "changePct": series.analysis.change_pct,
                "rangePct": series.analysis.range_pct,
                "volatilityPct": series.analysis.volatility_pct,
                "trend": series.analysis.trend,
                "decimals": dec,
                "cached": series.cached,
            },
            "analysis": series.analysis,
            "atr": { "period": 14, "value": atr },
            "levels": {
                "kind": "forex_levels",
                "supports": sr.supports,
                "resistances": sr.resistances
            },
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
        fetch_forex_series_for_state(
            state,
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
        fetch_forex_series_for_state(
            state,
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
    let confluence = if ltf_bias != "NEUTRAL" && ltf_bias == htf_bias {
        format!("aligned_{}", ltf_bias.to_ascii_lowercase())
    } else if ltf_bias != "NEUTRAL" && htf_bias != "NEUTRAL" {
        "conflicting".to_string()
    } else {
        "mixed".to_string()
    };

    let pd_str = smc
        .premium_discount
        .as_ref()
        .map(|p| format!("{} ({:.0}%)", p.zone, p.position * 100.0))
        .unwrap_or_else(|| "neutral".into());

    if mode == "score" {
        let sess = build_desk_session(Some(&symbol), Utc::now());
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
            sessions: Some(serde_json::to_value(&sess).unwrap_or(Value::Null)),
            calendar: None,
            correlations: None,
        });
        let signal_str = if pre.score >= 65 {
            "buy"
        } else if pre.score <= 35 {
            "sell"
        } else {
            "wait"
        };
        let conf_str = if pre.score >= 80 || pre.score <= 20 {
            "high"
        } else if pre.score >= 65 || pre.score <= 35 {
            "medium"
        } else {
            "low"
        };
        let regime_str = if ltf_series.analysis.trend == "sideways" {
            "ranging"
        } else {
            "trending"
        };
        let mut ui = serde_json::to_value(&pre).unwrap_or_else(|_| json!({}));
        let brief = format!(
            "SMC Score {symbol} {tf}: {} ({}/100) | HTF {htf_tf}={htf_bias} · LTF={ltf_bias} | P/D={pd_str}",
            signal_str.to_ascii_uppercase(),
            pre.score,
        );
        if let Some(obj) = ui.as_object_mut() {
            obj.insert("kind".into(), json!("forex_interpret"));
            obj.insert("symbol".into(), json!(symbol));
            obj.insert("timeframe".into(), json!(tf));
            obj.insert("htfTimeframe".into(), json!(htf_tf));
            obj.insert("last".into(), json!(ltf_series.analysis.last));
            obj.insert("decimals".into(), json!(dec));
            obj.insert("signal".into(), json!(signal_str));
            obj.insert("confidence".into(), json!(conf_str));
            obj.insert("tierLabel".into(), json!("SMC Multi-Layer Confluence"));
            obj.insert("regime".into(), json!(regime_str));
            obj.insert("ltfBias".into(), json!(ltf_bias));
            obj.insert("htfBias".into(), json!(htf_bias));
            obj.insert("nearestLevels".into(), json!(smc.nearest_levels));
            obj.insert("modelBrief".into(), json!(brief));
        }
        return ToolExecutionOutput {
            ui_output: ui,
            model_text: brief,
            is_error: false,
        };
    }

    let build_smc_card = |sym: &str,
                          tf_name: &str,
                          last_px: f64,
                          res: &charterm_core::ict_smc::IctSmcResult,
                          mtf_opt: Option<Value>| {
        json!({
            "kind": "forex_smc",
            "symbol": sym,
            "label": pair_info(sym).label,
            "timeframe": tf_name,
            "last": last_px,
            "decimals": dec,
            "swingLength": res.swing_length,
            "structure": res.structure,
            "fvg": res.fvg,
            "orderBlocks": res.order_blocks,
            "liquidity": res.liquidity,
            "drawOnLiquidity": res.draw_on_liquidity,
            "premiumDiscount": res.premium_discount,
            "nearestLevels": res.nearest_levels,
            "mtf": mtf_opt,
        })
    };

    if mode == "full" {
        let currs = currencies_for_pair(&symbol);
        let scope = args["calendarScope"].as_str().unwrap_or("today");
        let cal_res = build_desk_calendar(
            &state.http,
            &state.forex_cache,
            &state.calendar_stale,
            &state.calendar_endpoints,
            CalendarFilterParams {
                scope: Some(scope),
                currencies: &currs,
                min_impact: Some("medium"),
                limit: Some(8),
                preferred_source: None,
                bypass_cache: false,
                week_offset: 0,
            },
        )
        .await
        .ok();
        let cal_line = cal_res
            .as_ref()
            .map(|c| format!(" | Calendar({scope}): {} events ({} high)", c.events.len(), c.high_impact_count))
            .unwrap_or_default();
        let brief = format!(
            "SMC {symbol} (full) | HTF {htf_tf}={htf_bias} · LTF {tf}={ltf_bias} | P/D={pd_str} | FVG={} OB={} Liq={}{cal_line}",
            smc.fvg.len(),
            smc.order_blocks.len(),
            smc.liquidity.len(),
        );
        let mtf_obj = json!({
            "htfTimeframe": htf_tf,
            "htfBias": htf_bias,
            "ltfBias": ltf_bias,
            "confluence": confluence,
        });
        let main_card = build_smc_card(&symbol, &tf, ltf_series.analysis.last, &smc, Some(mtf_obj));
        let htf_card = htf_smc.as_ref().map(|hs| {
            build_smc_card(&symbol, &htf_tf, ltf_series.analysis.last, hs, None)
        });
        let sess_card = build_session_ui_payload(state, &symbol, &tf, Some(&ltf_series)).await;
        let cal_card = cal_res.as_ref().map(|c| {
            json!({
                "kind": "economic_calendar",
                "events": c.events,
                "from": c.from,
                "to": c.to,
                "highImpactCount": c.high_impact_count,
                "cached": c.cached,
                "scope": c.scope,
            })
        });
        let mut ui = json!({
            "kind": "forex_full",
            "mode": mode,
            "symbol": symbol,
            "timeframe": tf,
            "htfTimeframe": htf_tf,
            "last": ltf_series.analysis.last,
            "ltfBias": ltf_bias,
            "htfBias": htf_bias,
            "smc": main_card,
            "session": sess_card,
            "calendar": cal_card,
            "modelBrief": brief,
        });
        if let Some(hc) = htf_card {
            if htf_tf == "h4" {
                ui["smcH4"] = hc;
            } else {
                ui["smcH1"] = hc;
            }
        }
        return ToolExecutionOutput {
            ui_output: ui,
            model_text: brief,
            is_error: false,
        };
    }

    let brief = format!(
        "SMC {symbol} ({mode}) | HTF {htf_tf}={htf_bias} · LTF {tf}={ltf_bias} | P/D={pd_str} | FVG={} OB={} Liq={}",
        smc.fvg.len(),
        smc.order_blocks.len(),
        smc.liquidity.len(),
    );
    let mtf_obj = json!({
        "htfTimeframe": htf_tf,
        "htfBias": htf_bias,
        "ltfBias": ltf_bias,
        "confluence": confluence,
    });
    let mut ui = build_smc_card(&symbol, &tf, ltf_series.analysis.last, &smc, Some(mtf_obj));
    if let Some(obj) = ui.as_object_mut() {
        obj.insert("mode".into(), json!(mode));
        obj.insert("htfTimeframe".into(), json!(htf_tf));
        obj.insert("ltfBias".into(), json!(ltf_bias));
        obj.insert("htfBias".into(), json!(htf_bias));
        obj.insert("modelBrief".into(), json!(brief));
    }

    ToolExecutionOutput {
        ui_output: ui,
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
        let now_ms = Utc::now().timestamp_millis();
        let res = tokio::task::spawn_blocking(move || -> Result<_, String> {
            let canon = charterm_core::orb_engine::canonical_orb_symbol(&sym_c);
            let orb_tf = charterm_core::orb_engine::orb_timeframe_for(canon);
            let bars = st
                .candle_db
                .query_historical_candles(&crate::db::candle_db::QueryCandlesFilter {
                    symbol: canon,
                    timeframe: orb_tf,
                    from_ts: None,
                    to_ts: Some(now_ms),
                    before_ts: None,
                    limit: Some(250),
                    now_ms,
                })
                .unwrap_or_default();
            let live_px = st
                .feed_hub
                .active_candle_close(canon, orb_tf)
                .map(|(_, c)| c)
                .or_else(|| bars.last().map(|b| b.close));
            let live_state = crate::routes::desk_orb::evaluate_orb_live_state(
                &bars, canon, now_ms, live_px,
            );
            let (sigs, stats) = get_orb_portfolio_snapshot(&st.main_db, Some(canon), balance)?;
            Ok((canon, orb_tf, live_state, sigs, stats))
        })
        .await
        .map_err(|e| e.to_string())
        .and_then(|r| r);

        return match res {
            Ok((canon, orb_tf, live_state, sigs, stats)) => {
                let open_signal = sigs
                    .iter()
                    .find(|s| s.status == "PENDING" || s.status == "ACTIVE")
                    .cloned();
                let latest_signal = open_signal.clone().or_else(|| sigs.first().cloned());
                let text = format!(
                    "ORB+FVG ({canon} {orb_tf}): phase={} | {} tín hiệu | WinRate={:.1}% | NetPnL={:+.2}$",
                    live_state.phase,
                    sigs.len(),
                    stats.win_rate_pct,
                    stats.net_pnl_usd
                );
                ToolExecutionOutput {
                    ui_output: json!({
                        "kind": "market_playbook",
                        "mode": "orb",
                        "symbol": canon,
                        "timeframe": orb_tf,
                        "liveState": live_state,
                        "openSignal": open_signal,
                        "latestSignal": latest_signal,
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
        fetch_forex_series_for_state(
            state,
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
        fetch_forex_series_for_state(
            state,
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
            "symbol": report.symbol,
            "timeframe": report.timeframe,
            "htfTimeframe": report.htf_timeframe,
            "currentPrice": report.current_price,
            "decimals": report.decimals,
            "topVerdict": report.top_verdict,
            "setups": report.stage5_setups,
            "sizing": report.stage7_sizing,
            "audit": report.stage8_audit,
            "signal": report.signal,
            "backtest": report.backtest,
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
        if let Ok(s) = fetch_forex_series_for_state(
            state,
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
    let syms_out: Vec<String> = fetched.iter().map(|s| s.symbol.clone()).collect();
    let from = fetched.first().map(|s| s.from.clone()).unwrap_or_default();
    let to = fetched.first().map(|s| s.to.clone()).unwrap_or_default();
    let (matrix_val, pairs_val) = match &corr {
        charterm_core::correlation::CorrelationResultOut::Ok(cm) => (
            serde_json::to_value(&cm.matrix).unwrap_or_else(|_| json!([])),
            serde_json::to_value(&cm.pairs).unwrap_or_else(|_| json!([])),
        ),
        charterm_core::correlation::CorrelationResultOut::Err { .. } => (json!([]), json!([])),
    };

    ToolExecutionOutput {
        ui_output: json!({
            "kind": "market_compare",
            "mode": mode,
            "timeframe": tf,
            "from": from,
            "to": to,
            "symbols": syms_out,
            "matrix": matrix_val,
            "pairs": pairs_val,
            "performance": perf,
            "correlation": corr,
            "modelBrief": brief,
        }),
        model_text: brief,
        is_error: false,
    }
}

pub async fn run_market_scan(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let started = std::time::Instant::now();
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
        let score = res.ui_output["score"]
            .as_f64()
            .or_else(|| res.ui_output["score"]["scorePct"].as_f64())
            .unwrap_or(50.0);
        if score >= min_confluence {
            let last_px = res.ui_output["last"].as_f64().unwrap_or(0.0);
            let bias = res.ui_output["ltfBias"].as_str().unwrap_or("NEUTRAL");
            let sup = res.ui_output["nearestLevels"]["support"]
                .as_f64()
                .filter(|v| v.is_finite() && *v > 0.0)
                .unwrap_or_else(|| (last_px * 0.995).max(0.0));
            let res_lv = res.ui_output["nearestLevels"]["resistance"]
                .as_f64()
                .filter(|v| v.is_finite() && *v > 0.0)
                .unwrap_or_else(|| last_px * 1.005);
            let (entry_px, sl_px, tp_px, key_zone) = if bias == "BEARISH" {
                let sl = res_lv.max(last_px * 1.002);
                let risk = (sl - last_px).max(last_px * 0.002);
                let tp = sup.min(last_px - 2.0 * risk);
                (last_px, sl, tp, format!("R {:.2}", sl))
            } else {
                let sl = sup.min(last_px * 0.998);
                let risk = (last_px - sl).max(last_px * 0.002);
                let tp = res_lv.max(last_px + 2.0 * risk);
                (last_px, sl, tp, format!("S {:.2}", sl))
            };
            let risk = (entry_px - sl_px).abs();
            let reward = (tp_px - entry_px).abs();
            let rr_str = if risk > 0.0 {
                format!("1:{:.1}", reward / risk)
            } else {
                "1:2.0".to_string()
            };
            top_setups.push(json!({
                "symbol": sym,
                "timeframe": tf,
                "bias": bias,
                "confluenceScore": score,
                "keyZone": key_zone,
                "entryPrice": entry_px,
                "stopLoss": sl_px,
                "takeProfit": tp_px,
                "riskReward": rr_str,
                "last": last_px,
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

    let duration_ms = started.elapsed().as_millis() as u64;
    ToolExecutionOutput {
        ui_output: json!({
            "kind": "batch_scan_workflow",
            "scannedCount": results.len(),
            "qualifiedCount": top_setups.len(),
            "durationMs": duration_ms,
            "topSetups": top_setups,
            "discarded": discarded,
            "modelBrief": text,
        }),
        model_text: text,
        is_error: false,
    }
}

async fn build_session_ui_payload(
    state: &Arc<AppState>,
    symbol: &str,
    tf: &str,
    series_opt: Option<&ForexSeriesData>,
) -> Value {
    let now = Utc::now();
    let sess = build_desk_session(Some(symbol), now);
    let decimals = pair_info(symbol).decimals;
    let last_px = series_opt
        .map(|s| s.analysis.last)
        .or_else(|| {
            state
                .feed_hub
                .active_candle_close(symbol, tf)
                .map(|(_, c)| c)
        })
        .unwrap_or(0.0);
    let active_sessions: Vec<&str> = sess.sessions.iter().map(|s| s.label).collect();
    let active_killzones: Vec<&str> = sess.killzones.iter().map(|k| k.label).collect();
    let session_stats: Vec<Value> = sess
        .sessions
        .iter()
        .map(|s| {
            json!({
                "id": s.id,
                "label": s.label,
                "kind": s.kind,
                "high": last_px,
                "low": last_px,
                "range": 0.0,
                "rangePct": 0.0,
                "changePct": 0.0,
                "bars": 0,
            })
        })
        .collect();
    let killzone_stats: Vec<Value> = sess
        .killzones
        .iter()
        .map(|k| {
            json!({
                "id": k.id,
                "label": k.label,
                "kind": k.kind,
                "high": last_px,
                "low": last_px,
                "range": 0.0,
                "rangePct": 0.0,
                "changePct": 0.0,
                "bars": 0,
            })
        })
        .collect();
    let (ny_date, ny_min, _) = charterm_core::orb_engine::ny_calendar_info(now.timestamp_millis() as f64);
    let now_ny = format!("{:02}:{:02}", ny_min.div_euclid(60), ny_min.rem_euclid(60));
    let sb_active: Vec<&str> = sess
        .silver_bullets
        .iter()
        .filter(|b| b.active)
        .map(|b| b.label)
        .collect();
    let sb_windows: Vec<Value> = sess
        .silver_bullets
        .iter()
        .map(|b| {
            json!({
                "id": b.id,
                "label": b.label,
                "activeNow": b.active,
                "bars": 0,
            })
        })
        .collect();
    let day_key = now.format("%Y-%m-%d").to_string();

    json!({
        "kind": "forex_session",
        "symbol": symbol,
        "timeframe": tf,
        "dayKey": day_key,
        "last": last_px,
        "decimals": decimals,
        "activeSessions": active_sessions,
        "activeKillzones": active_killzones,
        "sessionStats": session_stats,
        "killzoneStats": killzone_stats,
        "silverBullet": {
            "nowNy": now_ny,
            "dayKeyNy": ny_date,
            "active": sb_active,
            "windows": sb_windows,
        },
        "session": sess,
    })
}

pub async fn run_market_session(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let raw_sym = args["symbol"].as_str().unwrap_or("XAUUSD");
    let symbol = resolve_symbol(raw_sym).unwrap_or_else(|| "XAUUSD".into());
    let tf = normalize_timeframe(args["timeframe"].as_str().unwrap_or("m15"));
    let sess = build_desk_session(Some(&symbol), Utc::now());
    let series_opt = fetch_forex_series_for_state(
        state,
        FetchSeriesParams {
            symbol: symbol.clone(),
            timeframe: tf.clone(),
            lookback_days: Some(2),
            limit: Some(120),
            before_ts: None,
            source: None,
            bypass_cache: false,
        },
    )
    .await
    .ok();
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
    let mut ui = build_session_ui_payload(state, &symbol, &tf, series_opt.as_ref()).await;
    if let Some(obj) = ui.as_object_mut() {
        obj.insert("modelBrief".into(), json!(brief));
    }
    ToolExecutionOutput {
        ui_output: ui,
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
                    "kind": "economic_calendar",
                    "events": cal.events,
                    "from": cal.from,
                    "to": cal.to,
                    "highImpactCount": cal.high_impact_count,
                    "cached": cal.cached,
                    "scope": cal.scope,
                    "calendar": cal,
                    "modelBrief": brief,
                }),
                model_text: brief,
                is_error: false,
            }
        }
        Err(e) => ToolExecutionOutput {
            ui_output: json!({
                "kind": "economic_calendar",
                "events": [],
                "error": e
            }),
            model_text: format!("Calendar unavailable: {e}"),
            is_error: false,
        },
    }
}

pub async fn run_market_news(_state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    let partition = args["partition"].as_str().unwrap_or("all").to_string();
    let category = args["category"].as_str().unwrap_or("all").to_string();
    let max_age_hours = args["maxAgeHours"].as_f64().unwrap_or(48.0);
    let limit = args["limit"].as_u64().unwrap_or(20).clamp(1, 40) as usize;
    let symbol = args["symbol"]
        .as_str()
        .map(|s| s.trim().to_string())
        .unwrap_or_default();
    let keyword = args["keyword"]
        .as_str()
        .map(|s| s.trim().to_string())
        .unwrap_or_default();
    let sources = args["sources"]
        .as_array()
        .map(|srcs| {
            let joined: Vec<&str> = srcs.iter().filter_map(|v| v.as_str()).collect();
            if joined.is_empty() {
                "all".to_string()
            } else {
                joined.join(",")
            }
        })
        .unwrap_or_else(|| "all".to_string());

    let opts = charterm_news::CliOptions {
        partition,
        sources,
        category,
        symbol,
        keyword,
        max_age_hours,
        limit,
        sources_file: std::env::var("CHARTERM_NEWS_SOURCES_FILE")
            .ok()
            .filter(|v| !v.trim().is_empty()),
        no_enrich: false,
        show_help: false,
    };

    run_market_news_with_options(opts).await
}

async fn run_market_news_with_options(opts: charterm_news::CliOptions) -> ToolExecutionOutput {
    let partition = opts.partition.clone();
    let joined = tokio::time::timeout(
        std::time::Duration::from_secs(12),
        tokio::task::spawn_blocking(move || charterm_news::run_news(opts)),
    )
    .await;

    let result = match joined {
        Ok(Ok(Ok(res))) => res,
        _ => {
            let msg = "charterm_news timeout or failed.";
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
        }
    };

    let parsed = serde_json::to_value(&result).unwrap_or_else(|_| json!({}));
    let articles = parsed["articles"].as_array().cloned().unwrap_or_default();
    let lines: Vec<String> = articles
        .iter()
        .take(10)
        .map(|a| {
            format!(
                "- [{}] {} ({})",
                a["sourceName"]
                    .as_str()
                    .unwrap_or(a["source"].as_str().unwrap_or("news")),
                a["title"].as_str().unwrap_or(""),
                a["fetchedAt"]
                    .as_str()
                    .or_else(|| a["publishedAt"].as_str())
                    .unwrap_or("")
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

#[cfg(test)]
mod market_news_tests {
    use super::*;
    use axum::{routing::get, Router};
    use tokio::net::TcpListener;

    #[tokio::test]
    async fn run_market_news_executes_in_process_and_handles_http_errors_gracefully() {
        let rss = r#"<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Mock FX</title>
<item><title>XAUUSD Gold breaks higher on Fed pause</title>
<link>http://127.0.0.1/article-1</link>
<description>Spot gold climbed above 2700.</description>
<pubDate>Sun, 13 Dec 2026 12:00:00 GMT</pubDate></item>
</channel></rss>"#;

        let app = Router::new()
            .route("/ok.xml", get(move || async move { rss }))
            .route(
                "/fail.xml",
                get(|| async { (axum::http::StatusCode::INTERNAL_SERVER_ERROR, "boom") }),
            );
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

        let tmp = std::env::temp_dir().join(format!("charterm-news-inproc-{}.json", std::process::id()));
        let sources_json = json!([
            {
                "key": "mock_ok",
                "name": "Mock FX",
                "url": format!("http://{addr}/ok.xml"),
                "partition": "hot_news",
                "category": "fundamental",
                "type": "rss"
            },
            {
                "key": "mock_fail",
                "name": "Broken Feed",
                "url": format!("http://{addr}/fail.xml"),
                "partition": "hot_news",
                "category": "fundamental",
                "type": "rss"
            }
        ]);
        std::fs::write(&tmp, sources_json.to_string()).unwrap();

        let opts = charterm_news::CliOptions {
            partition: "hot_news".into(),
            sources: "all".into(),
            category: "all".into(),
            symbol: "XAUUSD".into(),
            keyword: String::new(),
            max_age_hours: 720.0,
            limit: 10,
            sources_file: Some(tmp.to_string_lossy().into_owned()),
            no_enrich: true,
            show_help: false,
        };
        let out = run_market_news_with_options(opts).await;
        let _ = std::fs::remove_file(&tmp);

        assert!(!out.is_error);
        assert_eq!(out.ui_output["kind"], "forex_web_analysis");
        assert!(out.ui_output["totalArticles"].as_u64().unwrap_or(0) >= 1);
        assert!(out.model_text.contains("XAUUSD Gold breaks higher"));
    }
}
