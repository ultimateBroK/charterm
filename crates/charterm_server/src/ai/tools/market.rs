use crate::ai::decision::{
    format_decision_brief, DecisionInput, DecisionSessionsContext, DecisionStructureContext,
};
use crate::ai::tools::ToolExecutionOutput;
use crate::market::calendar::{build_desk_calendar, CalendarFilterParams};
use crate::market::indicators::build_desk_series_indicators_with_htf;
use crate::market::instruments::{all_known_pairs, pair_info, resolve_symbol, round_dec};
use crate::market::pa_config::{
    build_pa_config, currencies_for_pair, default_htf_for, default_swing_length,
    desk_analyze_lookback,
};
use crate::market::schedule::normalize_timeframe;
use crate::market::series_fetcher::{
    fetch_forex_series_for_state, FetchSeriesParams, ForexSeriesData,
};
use crate::market::session::build_desk_session;
use crate::state::AppState;
use charterm_core::correlation::{compute_correlation_matrix, CorrelationInput, SeriesInput};
use charterm_core::price_action::{evaluate_live_pa_signal, ExecModel, PaBar};
use charterm_core::support_resistance::{compute_local_atr, SrBar, SupportResistanceResult};
use charterm_core::swing::detect_swings;
use charterm_core::types::Bar;
use chrono::{Timelike, Utc};
use futures_util::stream::{self, StreamExt};
use serde_json::{json, Value};
use std::collections::HashSet;
use std::sync::Arc;

fn to_core_bars(series: &ForexSeriesData) -> Vec<Bar> {
    series
        .bars
        .iter()
        .map(|b| Bar {
            time: Some(b.timestamp as f64),
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: Some(b.volume),
        })
        .collect()
}

fn to_pa_bars(series: &ForexSeriesData) -> Vec<PaBar> {
    series
        .bars
        .iter()
        .map(|b| PaBar {
            ts_ms: b.timestamp as f64,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: b.volume,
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

#[derive(Clone, Debug)]
struct SwingStructureSummary {
    bias: &'static str,
    pattern: &'static str,
    last_swings: Vec<Value>,
}

fn infer_swing_structure(
    series: &ForexSeriesData,
    swing_length: usize,
    decimals: u32,
) -> SwingStructureSummary {
    let bars = to_core_bars(series);
    let swings = detect_swings(&bars, swing_length.max(2));
    let mut highs: Vec<f64> = Vec::new();
    let mut lows: Vec<f64> = Vec::new();
    let mut last_swings: Vec<Value> = Vec::new();

    for pt in swings.points.iter().rev().take(6).rev() {
        let px = round_dec(pt.level, decimals);
        let label = if pt.is_high {
            let l = highs
                .last()
                .map(|prev| if pt.level > *prev { "HH" } else { "LH" })
                .unwrap_or("SH");
            highs.push(pt.level);
            l
        } else {
            let l = lows
                .last()
                .map(|prev| if pt.level > *prev { "HL" } else { "LL" })
                .unwrap_or("SL");
            lows.push(pt.level);
            l
        };
        let ts = series
            .bars
            .get(pt.index)
            .map(|b| b.timestamp)
            .unwrap_or(0);
        last_swings.push(json!({
            "kind": if pt.is_high { "high" } else { "low" },
            "label": label,
            "price": px,
            "timestamp": ts,
        }));
    }

    let h_trend = if highs.len() >= 2 {
        let (prev, curr) = (highs[highs.len() - 2], highs[highs.len() - 1]);
        if curr > prev {
            1
        } else if curr < prev {
            -1
        } else {
            0
        }
    } else {
        0
    };
    let l_trend = if lows.len() >= 2 {
        let (prev, curr) = (lows[lows.len() - 2], lows[lows.len() - 1]);
        if curr > prev {
            1
        } else if curr < prev {
            -1
        } else {
            0
        }
    } else {
        0
    };

    let (bias, pattern) = match (h_trend, l_trend) {
        (1, 1) => ("BULLISH", "HH/HL"),
        (-1, -1) => ("BEARISH", "LH/LL"),
        (1, 0) | (0, 1) => ("BULLISH", "HH/HL"),
        (-1, 0) | (0, -1) => ("BEARISH", "LH/LL"),
        _ => ("NEUTRAL", "MIXED"),
    };

    SwingStructureSummary {
        bias,
        pattern,
        last_swings,
    }
}

fn nearest_sr(sr: &SupportResistanceResult, last_px: f64, decimals: u32) -> Value {
    let support = sr
        .supports
        .iter()
        .copied()
        .filter(|&v| v.is_finite() && v > 0.0 && v <= last_px)
        .max_by(|a, b| a.total_cmp(b))
        .or_else(|| sr.supports.first().copied())
        .map(|v| round_dec(v, decimals));
    let resistance = sr
        .resistances
        .iter()
        .copied()
        .filter(|&v| v.is_finite() && v >= last_px)
        .min_by(|a, b| a.total_cmp(b))
        .or_else(|| sr.resistances.first().copied())
        .map(|v| round_dec(v, decimals));
    json!({ "support": support, "resistance": resistance })
}

fn serialize_pivot_compact(pivot: Option<&crate::market::indicators::PivotBlock>) -> Value {
    let Some(p) = pivot else {
        return Value::Null;
    };
    json!({
        "method": p.method,
        "anchor": p.anchor,
        "pivot": p.pivot,
        "r1": p.r1,
        "r2": p.r2,
        "r3": p.r3,
        "s1": p.s1,
        "s2": p.s2,
        "s3": p.s3,
        "basis": p.basis,
    })
}

fn serialize_sr_payload(sr: &SupportResistanceResult, max_zones: usize) -> Value {
    let levels: Vec<_> = sr.levels.iter().take(max_zones).cloned().collect();
    json!({
        "kind": "forex_levels",
        "method": sr.method,
        "supports": sr.supports.iter().copied().take(4).collect::<Vec<_>>(),
        "resistances": sr.resistances.iter().copied().take(4).collect::<Vec<_>>(),
        "levels": levels,
    })
}

fn build_pa_frame_payload(
    symbol: &str,
    tf: &str,
    series: &ForexSeriesData,
    htf_series: Option<&ForexSeriesData>,
    decimals: u32,
    swing_len_override: Option<usize>,
    in_kz: bool,
    has_news: bool,
) -> Value {
    let swing_len = swing_len_override.unwrap_or_else(|| default_swing_length(tf));
    let swings = infer_swing_structure(series, swing_len, decimals);
    let htf_bars = htf_series.map(|s| s.bars.as_slice());
    let ind = build_desk_series_indicators_with_htf(&series.bars, htf_bars, tf, decimals);
    let atr_val = ind.atr.value.unwrap_or_else(|| {
        round_dec(compute_local_atr(&to_sr_bars(series), 14), decimals)
    });
    let last_px = series.analysis.last;
    let atr_pct = ind.atr.pct.or_else(|| {
        (last_px > 0.0).then(|| round_dec((atr_val / last_px) * 100.0, 2))
    });

    let htf_tf = default_htf_for(tf).unwrap_or("h4");
    let pa_cfg = build_pa_config(
        symbol,
        tf,
        htf_tf,
        10_000.0,
        1.0,
        ExecModel::Confirmation,
        false,
    );
    let ltf_pa_bars = to_pa_bars(series);
    let htf_pa_bars = htf_series.map(to_pa_bars).unwrap_or_default();
    let pa_eval = evaluate_live_pa_signal(
        &ltf_pa_bars,
        &htf_pa_bars,
        10_000.0,
        &pa_cfg,
        in_kz,
        has_news,
        None,
    );

    let winner = pa_eval
        .winner
        .as_ref()
        .map(|w| serde_json::to_value(w).unwrap_or(Value::Null))
        .or_else(|| {
            pa_eval
                .alternatives
                .first()
                .map(|a| serde_json::to_value(a).unwrap_or(Value::Null))
        });
    let alternatives: Vec<Value> = pa_eval
        .alternatives
        .iter()
        .take(3)
        .map(|a| serde_json::to_value(a).unwrap_or(Value::Null))
        .collect();

    let pivot_json = serialize_pivot_compact(ind.pivot.as_ref());
    let sr_json = serialize_sr_payload(&ind.sr, 8);
    let nearest = nearest_sr(&ind.sr, last_px, decimals);

    json!({
        "kind": "forex_pa",
        "symbol": symbol,
        "label": pair_info(symbol).label,
        "timeframe": tf,
        "last": last_px,
        "changePct": series.analysis.change_pct,
        "trend": series.analysis.trend,
        "decimals": decimals,
        "bars": series.bars.len(),
        "swingLength": swing_len,
        "swingBias": swings.bias,
        "swingPattern": swings.pattern,
        "lastSwings": swings.last_swings,
        "atr": {
            "period": 14,
            "value": atr_val,
            "pct": atr_pct,
        },
        "pivot": pivot_json,
        "sr": sr_json,
        "nearestLevels": nearest,
        "candle": {
            "relativeAtr": round_dec(pa_eval.relative_atr, 2),
            "closeThird": pa_eval.close_third,
            "isDisplacement": pa_eval.is_displacement,
            "htfBias": pa_eval.htf_bias,
        },
        "setup": winner,
        "alternatives": alternatives,
    })
}

fn score_pa_confluence(
    symbol: &str,
    tf: &str,
    htf_tf: &str,
    frame: &Value,
    htf_bias: &str,
    in_session: bool,
    is_vi: bool,
) -> Value {
    let last_px = frame["last"].as_f64().unwrap_or(0.0);
    let decimals = frame["decimals"].as_u64().unwrap_or(5) as u32;
    let trend = frame["trend"].as_str().unwrap_or("sideways");
    let swing_bias = frame["swingBias"].as_str().unwrap_or("NEUTRAL");
    let swing_pattern = frame["swingPattern"].as_str().unwrap_or("MIXED");
    let atr_val = frame["atr"]["value"].as_f64().unwrap_or(0.0).max(1e-9);

    let mut factors: Vec<Value> = Vec::new();
    let mut available: Vec<&str> = Vec::new();
    let mut missing: Vec<&str> = Vec::new();
    let mut bull = 0.0_f64;
    let mut bear = 0.0_f64;
    let mut neutral = 0.0_f64;

    let mut push_factor = |id: &str, family: &str, side: &str, weight: f64, detail: String| {
        match side {
            "bull" => bull += weight,
            "bear" => bear += weight,
            _ => neutral += weight,
        }
        factors.push(json!({
            "id": id,
            "family": family,
            "side": side,
            "weight": round_dec(weight, 2),
            "detail": detail,
        }));
    };

    available.push("Swing");
    let tf_up = tf.to_ascii_uppercase();
    match swing_bias {
        "BULLISH" | "BEARISH" => {
            let side = if swing_bias == "BULLISH" { "bull" } else { "bear" };
            let detail = if is_vi {
                format!("Cấu trúc {swing_pattern} ({tf_up})")
            } else {
                format!("{swing_pattern} structure ({tf_up})")
            };
            push_factor("Swing", "structure", side, 1.8, detail);
        }
        _ => {
            let detail = if is_vi {
                format!("Cấu trúc đi ngang ({swing_pattern})")
            } else {
                format!("Sideways structure ({swing_pattern})")
            };
            push_factor("Swing", "structure", "neutral", 0.6, detail);
        }
    }

    if htf_bias != "UNAVAILABLE" {
        available.push("MTF");
        let htf_up = htf_tf.to_ascii_uppercase();
        if htf_bias == swing_bias && swing_bias != "NEUTRAL" {
            let side = if htf_bias == "BULLISH" { "bull" } else { "bear" };
            let detail = if is_vi {
                format!("HTF {htf_up} đồng pha LTF")
            } else {
                format!("HTF {htf_up} aligned with LTF")
            };
            push_factor("MTF", "structure", side, 2.0, detail);
        } else if htf_bias == "BULLISH" {
            let detail = if is_vi {
                format!("HTF {htf_up} tăng, LTF chưa đồng pha")
            } else {
                format!("Bullish HTF {htf_up}, LTF not aligned")
            };
            push_factor("MTF", "structure", "bull", 1.1, detail);
        } else if htf_bias == "BEARISH" {
            let detail = if is_vi {
                format!("HTF {htf_up} giảm, LTF chưa đồng pha")
            } else {
                format!("Bearish HTF {htf_up}, LTF not aligned")
            };
            push_factor("MTF", "structure", "bear", 1.1, detail);
        } else {
            let detail = if is_vi {
                format!("HTF {htf_up} trung tính")
            } else {
                format!("Neutral HTF {htf_up}")
            };
            push_factor("MTF", "structure", "neutral", 0.6, detail);
        }
    } else {
        missing.push("HTF");
    }

    let sup = frame["nearestLevels"]["support"].as_f64();
    let res = frame["nearestLevels"]["resistance"].as_f64();
    if sup.is_some() || res.is_some() {
        available.push("S/R");
        let sup_dist = sup.map(|s| (last_px - s).abs() / atr_val);
        let res_dist = res.map(|r| (r - last_px).abs() / atr_val);
        match (sup_dist, res_dist) {
            (Some(sd), Some(rd)) if sd <= 1.2 && sd < rd => {
                let d = if is_vi {
                    format!("Gần hỗ trợ {:.*} ({sd:.1} ATR)", decimals as usize, sup.unwrap())
                } else {
                    format!("Near support {:.*} ({sd:.1} ATR)", decimals as usize, sup.unwrap())
                };
                push_factor("SR", "sr_location", "bull", 1.4, d);
            }
            (Some(sd), Some(rd)) if rd <= 1.2 && rd < sd => {
                let d = if is_vi {
                    format!("Gần kháng cự {:.*} ({rd:.1} ATR)", decimals as usize, res.unwrap())
                } else {
                    format!("Near resistance {:.*} ({rd:.1} ATR)", decimals as usize, res.unwrap())
                };
                push_factor("SR", "sr_location", "bear", 1.4, d);
            }
            (Some(sd), None) if sd <= 1.2 => {
                let d = if is_vi {
                    format!("Sát hỗ trợ {:.*}", decimals as usize, sup.unwrap())
                } else {
                    format!("At support {:.*}", decimals as usize, sup.unwrap())
                };
                push_factor("SR", "sr_location", "bull", 1.2, d);
            }
            (None, Some(rd)) if rd <= 1.2 => {
                let d = if is_vi {
                    format!("Sát kháng cự {:.*}", decimals as usize, res.unwrap())
                } else {
                    format!("At resistance {:.*}", decimals as usize, res.unwrap())
                };
                push_factor("SR", "sr_location", "bear", 1.2, d);
            }
            _ => {
                let d = if is_vi {
                    "Giá ở khoảng giữa hai cản S/R"
                } else {
                    "Price between S/R levels"
                };
                push_factor("SR", "sr_location", "neutral", 0.5, d.into());
            }
        }
    } else {
        missing.push("S/R");
    }

    if let Some(pivot) = frame["pivot"]["pivot"].as_f64() {
        available.push("Pivot");
        if last_px > pivot {
            let d = if is_vi {
                format!("Trên Pivot {:.*}", decimals as usize, pivot)
            } else {
                format!("Above Pivot {:.*}", decimals as usize, pivot)
            };
            push_factor("Pivot", "pivot", "bull", 0.8, d);
        } else if last_px < pivot {
            let d = if is_vi {
                format!("Dưới Pivot {:.*}", decimals as usize, pivot)
            } else {
                format!("Below Pivot {:.*}", decimals as usize, pivot)
            };
            push_factor("Pivot", "pivot", "bear", 0.8, d);
        }
    }

    let close_third = frame["candle"]["closeThird"].as_str().unwrap_or("middle_third");
    let rel_atr = frame["candle"]["relativeAtr"].as_f64().unwrap_or(1.0);
    let disp = frame["candle"]["isDisplacement"].as_bool().unwrap_or(false);
    available.push("Candle");
    match close_third {
        "top_third" => {
            let d = if is_vi {
                format!("Đóng 1/3 trên ({rel_atr:.1}x ATR)")
            } else {
                format!("Top-third close ({rel_atr:.1}x ATR)")
            };
            push_factor("Candle", "price_action", "bull", if disp { 1.3 } else { 0.8 }, d);
        }
        "bottom_third" => {
            let d = if is_vi {
                format!("Đóng 1/3 dưới ({rel_atr:.1}x ATR)")
            } else {
                format!("Bottom-third close ({rel_atr:.1}x ATR)")
            };
            push_factor("Candle", "price_action", "bear", if disp { 1.3 } else { 0.8 }, d);
        }
        _ => {
            let d = if is_vi {
                format!("Đóng giữa thân ({rel_atr:.1}x ATR)")
            } else {
                format!("Mid-range close ({rel_atr:.1}x ATR)")
            };
            push_factor("Candle", "price_action", "neutral", 0.4, d);
        }
    }

    if in_session {
        available.push("Session");
        let d = if is_vi {
            "Trong phiên thanh khoản chính"
        } else {
            "Active liquid session"
        };
        push_factor("Session", "timing", "neutral", 0.5, d.into());
    }

    let total_dir = bull + bear;
    let ratio = if total_dir > 0.0 {
        (bull - bear) / (total_dir + 0.5 * neutral)
    } else {
        0.0
    };
    let score = (50.0 + 50.0 * ratio.clamp(-1.0, 1.0)).round() as i64;
    let bull_pct = if total_dir > 0.0 { ((bull / total_dir) * 100.0).round() as i64 } else { 50 };
    let bear_pct = if total_dir > 0.0 { ((bear / total_dir) * 100.0).round() as i64 } else { 50 };
    let signal = if score >= 65 {
        "buy"
    } else if score <= 35 {
        "sell"
    } else {
        "wait"
    };
    let confidence = if score >= 80 || score <= 20 {
        "high"
    } else if score >= 65 || score <= 35 {
        "medium"
    } else {
        "low"
    };
    let regime = if trend == "sideways" { "ranging" } else { "trending" };

    let brief = format!(
        "PA Score {symbol} {tf}: {} ({score}/100), HTF {htf_tf}={htf_bias}, LTF={swing_bias} ({swing_pattern})",
        signal.to_ascii_uppercase(),
    );

    json!({
        "kind": "forex_interpret",
        "symbol": symbol,
        "timeframe": tf,
        "htfTimeframe": htf_tf,
        "last": last_px,
        "decimals": decimals,
        "score": score,
        "bull": round_dec(bull, 2),
        "bear": round_dec(bear, 2),
        "neutral": round_dec(neutral, 2),
        "net": round_dec(bull - bear, 2),
        "bullPct": bull_pct,
        "bearPct": bear_pct,
        "scorePct": if bull >= bear { bull_pct } else { bear_pct },
        "signal": signal,
        "confidence": confidence,
        "tierLabel": "PA & S/R Confluence",
        "regime": regime,
        "ltfBias": swing_bias,
        "htfBias": htf_bias,
        "nearestLevels": frame["nearestLevels"],
        "factors": factors,
        "available": available,
        "missing": missing,
        "familyAlignment": {
            "alignedBull": factors.iter().filter(|f| f["side"] == "bull").count(),
            "alignedBear": factors.iter().filter(|f| f["side"] == "bear").count(),
        },
        "modelBrief": brief,
    })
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

    let requested_modules: HashSet<String> = args["modules"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.as_str().map(|s| s.trim().to_ascii_lowercase()))
                .collect()
        })
        .unwrap_or_default();
    let wants = |m: &str| requested_modules.is_empty() || requested_modules.contains(m);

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
    let ind = build_desk_series_indicators_with_htf(&series.bars, None, &tf, dec);
    let atr = ind
        .atr
        .value
        .unwrap_or_else(|| round_dec(compute_local_atr(&to_sr_bars(&series), 14), dec));
    let atr_pct = ind.atr.pct;
    let pivot_json = if wants("pivot_fib") {
        serialize_pivot_compact(ind.pivot.as_ref())
    } else {
        Value::Null
    };

    let sr_levels = if wants("sr") {
        let mut payload = serialize_sr_payload(&ind.sr, 8);
        if wants("pivot_fib") && !pivot_json.is_null() {
            payload["pivot"] = pivot_json.clone();
        }
        payload["atr"] = json!({ "period": 14, "value": atr, "pct": atr_pct });
        payload
    } else {
        Value::Null
    };

    let evaluated_pos = args
        .get("position")
        .filter(|p| p.is_object())
        .map(|p| evaluate_position_against_bars(&series, p));

    let session = if wants("session") && intent != "levels" {
        serde_json::to_value(build_desk_session(Some(&symbol), Utc::now())).unwrap_or(Value::Null)
    } else {
        Value::Null
    };

    let pa_summary = if wants("price_action") {
        let sw = infer_swing_structure(&series, default_swing_length(&tf), dec);
        let cfg = build_pa_config(
            &symbol,
            &tf,
            default_htf_for(&tf).unwrap_or("h4"),
            10_000.0,
            1.0,
            ExecModel::Confirmation,
            false,
        );
        let pa_eval = evaluate_live_pa_signal(&to_pa_bars(&series), &[], 10_000.0, &cfg, false, false, None);
        json!({
            "swingBias": sw.bias,
            "swingPattern": sw.pattern,
            "lastSwings": sw.last_swings,
            "relativeAtr": round_dec(pa_eval.relative_atr, 2),
            "closeThird": pa_eval.close_third,
            "isDisplacement": pa_eval.is_displacement,
        })
    } else {
        Value::Null
    };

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

    let res_levels: Vec<f64> = ind.sr.resistances.iter().copied().take(3).collect();
    let sup_levels: Vec<f64> = ind.sr.supports.iter().copied().take(3).collect();
    let pivot_note = ind
        .pivot
        .as_ref()
        .filter(|_| wants("pivot_fib"))
        .map(|p| format!(" | Pivot={:.dec$}", p.pivot, dec = dec as usize))
        .unwrap_or_default();
    let pa_note = pa_summary
        .get("swingPattern")
        .and_then(|v| v.as_str())
        .map(|pat| {
            let bias = pa_summary["swingBias"].as_str().unwrap_or("NEUTRAL");
            format!(" | Swing={bias} ({pat})")
        })
        .unwrap_or_default();

    let brief = format!(
        "{symbol} {} last={:.dec$} chg={:+.2}% trend={} ATR(14)={atr:.dec$}{pivot_note}{pa_note} | R={res_levels:?} | S={sup_levels:?}{pos_text}",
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
                "description": Value::Null,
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
            "atr": { "period": 14, "value": atr, "pct": atr_pct },
            "pivot": pivot_json,
            "levels": sr_levels,
            "priceAction": pa_summary,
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

pub async fn run_market_plan(state: &Arc<AppState>, args: Value) -> ToolExecutionOutput {
    run_market_plan_for_locale(state, args, true).await
}

pub async fn run_market_plan_for_locale(
    state: &Arc<AppState>,
    args: Value,
    is_vi: bool,
) -> ToolExecutionOutput {
    let raw_sym = args["symbol"].as_str().unwrap_or("XAUUSD");
    let Some(symbol) = resolve_symbol(raw_sym) else {
        let msg = format!("Symbol `{raw_sym}` chưa được hỗ trợ.");
        return ToolExecutionOutput {
            ui_output: json!({ "error": msg }),
            model_text: msg,
            is_error: true,
        };
    };

    let mode = args["mode"].as_str().unwrap_or("full");
    let default_tf = if mode == "structure" { "h1" } else { "m15" };
    let tf = normalize_timeframe(args["timeframe"].as_str().unwrap_or(default_tf));
    let htf_tf = args["htfTimeframe"]
        .as_str()
        .map(normalize_timeframe)
        .unwrap_or_else(|| default_htf_for(&tf).unwrap_or("h4").to_string());
    let swing_len_override = args["swingLength"].as_u64().map(|v| v as usize);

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
    let htf_series = htf_res.ok().filter(|s| mode != "full" || s.source == ltf_series.source);
    let sess_now = build_desk_session(Some(&symbol), Utc::now());
    let in_kz = !sess_now.killzones.is_empty();
    let in_session = !sess_now.sessions.is_empty();

    let htf_bias = htf_series
        .as_ref()
        .map(|hs| infer_swing_structure(hs, default_swing_length(&htf_tf), dec).bias)
        .unwrap_or("UNAVAILABLE");

    let main_frame = build_pa_frame_payload(
        &symbol,
        &tf,
        &ltf_series,
        htf_series.as_ref(),
        dec,
        swing_len_override,
        in_kz,
        false,
    );
    let ltf_bias = main_frame["swingBias"].as_str().unwrap_or("NEUTRAL").to_string();

    if mode == "score" {
        let mut ui = score_pa_confluence(&symbol, &tf, &htf_tf, &main_frame, htf_bias, in_session, is_vi);
        let mut brief = ui["modelBrief"].as_str().unwrap_or("").to_string();
        let decision_in = DecisionInput {
            symbol: symbol.clone(),
            timeframe: tf.clone(),
            stance: ui["signal"].as_str().unwrap_or("wait").to_string(),
            last_price: ltf_series.analysis.last,
            confluence_score: ui["score"].as_i64(),
            tier: ui["tier"].as_str().map(str::to_string),
            smc: Some(DecisionStructureContext {
                bias: Some(ltf_bias.clone()),
                zone: None,
                last_structure: main_frame["swingPattern"].as_str().map(str::to_string),
                sweep: None,
            }),
            sessions: Some(DecisionSessionsContext {
                killzones: Some(sess_now.killzones.iter().map(|k| k.label.to_string()).collect()),
                silver_bullet: Some(!sess_now.silver_bullets.is_empty()),
            }),
            macro_context: None,
        };
        let dres = state.decision.evaluate(decision_in).await;
        if dres.available {
            let dbrief = format_decision_brief(&dres);
            if !dbrief.is_empty() {
                brief.push_str("\n\n");
                brief.push_str(&dbrief);
                ui["modelBrief"] = json!(brief);
            }
            if let Ok(dv) = serde_json::to_value(&dres) {
                ui["decision"] = dv;
            }
        }
        return ToolExecutionOutput {
            ui_output: ui,
            model_text: brief,
            is_error: false,
        };
    }

    if mode == "full" {
        let currs = currencies_for_pair(&symbol);
        let scope = args["calendarScope"].as_str().unwrap_or("today");
        let include_m5 = args["includeM5"].as_bool().unwrap_or(true);
        let frames: Vec<String> = ["h4", "h1", "m30", "m15", "m5"]
            .into_iter()
            .filter(|&frame| frame != tf && frame != htf_tf && (frame != "m5" || include_m5))
            .map(String::from)
            .collect();

        let extra_fut = stream::iter(frames)
            .map(|frame| {
                let fetch = fetch_forex_series_for_state(
                    state,
                    FetchSeriesParams {
                        symbol: symbol.clone(),
                        timeframe: frame.clone(),
                        lookback_days: Some(desk_analyze_lookback(&frame)),
                        limit: Some(200),
                        before_ts: None,
                        source: Some(ltf_series.source.clone()),
                        bypass_cache: false,
                    },
                );
                async move { (frame, fetch.await) }
            })
            .buffered(2)
            .collect::<Vec<_>>();

        let calendar_fut = build_desk_calendar(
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
        );

        let score_ui = score_pa_confluence(&symbol, &tf, &htf_tf, &main_frame, htf_bias, in_session, is_vi);
        // Decision model needs the calendar and primary frames, but not the other timeframes
        // or the session card. Start it as soon as its own inputs are complete.
        let decision_fut = async {
            let cal_res = calendar_fut.await.ok();
            let has_high_news = cal_res.as_ref().is_some_and(|c| c.high_impact_count > 0);
            let decision_in = DecisionInput {
                symbol: symbol.clone(),
                timeframe: tf.clone(),
                stance: score_ui["signal"].as_str().unwrap_or("wait").to_string(),
                last_price: ltf_series.analysis.last,
                confluence_score: score_ui["score"].as_i64(),
                tier: score_ui["tier"].as_str().map(str::to_string),
                smc: Some(DecisionStructureContext {
                    bias: Some(ltf_bias.clone()),
                    zone: None,
                    last_structure: main_frame["swingPattern"].as_str().map(str::to_string),
                    sweep: None,
                }),
                sessions: Some(DecisionSessionsContext {
                    killzones: Some(sess_now.killzones.iter().map(|k| k.label.to_string()).collect()),
                    silver_bullet: Some(!sess_now.silver_bullets.is_empty()),
                }),
                macro_context: has_high_news.then(|| "high_impact_news_today".to_string()),
            };
            let dres = state.decision.evaluate(decision_in).await;
            (cal_res, has_high_news, dres)
        };
        let ((cal_res, has_high_news, dres), extra, sess_card) = tokio::join!(
            decision_fut,
            extra_fut,
            build_session_ui_payload(state, &symbol, &tf, Some(&ltf_series)),
        );
        let cal_line = cal_res
            .as_ref()
            .map(|c| {
                format!(
                    " | Calendar({scope}): {} events ({} high)",
                    c.events.len(),
                    c.high_impact_count
                )
            })
            .unwrap_or_default();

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

        let mut missing: Vec<String> = Vec::new();
        let mut brief = format!(
            "PA Plan {symbol} ({}, {}), HTF {htf_tf}={htf_bias}, LTF {tf}={ltf_bias} ({}), Score={}/100 ({}), S/R={:?}/{:?}{cal_line}",
            ltf_series.source,
            ltf_series.analysis.last,
            main_frame["swingPattern"].as_str().unwrap_or("MIXED"),
            score_ui["score"].as_i64().unwrap_or(50),
            score_ui["signal"].as_str().unwrap_or("wait").to_ascii_uppercase(),
            main_frame["nearestLevels"]["support"],
            main_frame["nearestLevels"]["resistance"],
        );

        let mut ui = json!({
            "kind": "market_plan_full",
            "mode": mode,
            "symbol": symbol,
            "timeframe": tf,
            "htfTimeframe": htf_tf,
            "last": ltf_series.analysis.last,
            "ltfBias": ltf_bias,
            "htfBias": (htf_bias != "UNAVAILABLE").then_some(htf_bias),
            "source": ltf_series.source,
            "pa": main_frame,
            "score": score_ui,
            "session": sess_card,
            "calendar": cal_card,
        });

        if tf != htf_tf {
            if let Some(hs) = htf_series.as_ref() {
                let htf_frame = build_pa_frame_payload(
                    &symbol,
                    &htf_tf,
                    hs,
                    None,
                    dec,
                    None,
                    in_kz,
                    has_high_news,
                );
                brief.push_str(&format!(" | {htf_tf} S/R={}/{}",
                    htf_frame["nearestLevels"]["support"], htf_frame["nearestLevels"]["resistance"]));
                ui[format!("pa{}", htf_tf.to_ascii_uppercase())] = htf_frame;
            } else {
                missing.push(htf_tf.to_ascii_uppercase());
            }
        }

        for (frame, result) in extra {
            let Some(series) = result.ok().filter(|s| s.source == ltf_series.source) else {
                missing.push(frame.to_ascii_uppercase());
                continue;
            };
            let payload = build_pa_frame_payload(
                &symbol,
                &frame,
                &series,
                htf_series.as_ref(),
                dec,
                None,
                in_kz,
                has_high_news,
            );
            let bias = payload["swingBias"].as_str().unwrap_or("NEUTRAL").to_string();
            let pat = payload["swingPattern"].as_str().unwrap_or("MIXED").to_string();
            let last = series.analysis.last;
            let levels = &payload["nearestLevels"];
            brief.push_str(&format!(" | {frame}={bias}({pat}) @ {last} S/R={}/{}",
                levels["support"], levels["resistance"]));
            ui[format!("pa{}", frame.to_ascii_uppercase())] = payload;

        }

        if cal_res.is_none() {
            missing.push("calendar".into());
        }
        if dres.available {
            let dbrief = format_decision_brief(&dres);
            if !dbrief.is_empty() {
                brief.push_str("\n\n");
                brief.push_str(&dbrief);
            }
            if let Ok(dv) = serde_json::to_value(&dres) {
                ui["decision"] = dv;
            }
        }
        if !missing.is_empty() {
            brief.push_str(&format!(" | Unavailable: {}", missing.join(", ")));
            ui["missing"] = json!(missing);
        }
        ui["modelBrief"] = json!(brief);
        return ToolExecutionOutput {
            ui_output: ui,
            model_text: brief,
            is_error: false,
        };
    }

    let brief = format!(
        "PA {symbol} {tf} @ {}, HTF {htf_tf}={htf_bias}, LTF={ltf_bias} ({}), ATR={}",
        ltf_series.analysis.last,
        main_frame["swingPattern"].as_str().unwrap_or("MIXED"),
        main_frame["atr"]["value"],
    );
    let mut ui = main_frame;
    if let Some(obj) = ui.as_object_mut() {
        obj.insert("mode".into(), json!(mode));
        obj.insert("htfTimeframe".into(), json!(htf_tf));
        obj.insert("htfBias".into(), json!(htf_bias));
        obj.insert("ltfBias".into(), json!(ltf_bias));
        obj.insert("modelBrief".into(), json!(brief));
    }

    ToolExecutionOutput {
        ui_output: ui,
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
        .join(", ");
    let brief = format!("Compare ({mode}, {tf}): {perf_str}");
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
                let pa = run_market_plan(
                    &st_inner,
                    json!({ "symbol": sym, "timeframe": tf, "mode": "score" }),
                )
                .await;
                (sym, tf, pa)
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
        let score = res.ui_output["score"].as_f64().unwrap_or(50.0);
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
        "PA Scan: {} pairs scanned, {} qualified (min={min_confluence}). {}",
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

fn minute_in_window(minute: u32, start: u32, end: u32) -> bool {
    if start < end {
        minute >= start && minute < end
    } else {
        minute >= start || minute < end
    }
}

fn compute_window_stats(
    series_opt: Option<&ForexSeriesData>,
    start_min_utc: u32,
    end_min_utc: u32,
    decimals: u32,
) -> (Value, Value, Value, Value, Value, usize) {
    let Some(series) = series_opt else {
        return (Value::Null, Value::Null, Value::Null, Value::Null, Value::Null, 0);
    };
    let mut matched: Vec<_> = series
        .bars
        .iter()
        .filter(|b| {
            chrono::DateTime::from_timestamp_millis(b.timestamp)
                .map(|dt| minute_in_window(dt.hour() * 60 + dt.minute(), start_min_utc, end_min_utc))
                .unwrap_or(false)
        })
        .collect();
    // Limit to the most recent 24h worth of matched bars to keep session range current.
    if let Some(latest_ts) = series.bars.last().map(|b| b.timestamp) {
        let cutoff = latest_ts - 24 * 3600 * 1000;
        matched.retain(|b| b.timestamp >= cutoff);
    }
    if matched.is_empty() {
        return (Value::Null, Value::Null, Value::Null, Value::Null, Value::Null, 0);
    }
    let high = matched.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
    let low = matched.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);
    let first_open = matched.first().map(|b| b.open).unwrap_or(0.0);
    let last_close = matched.last().map(|b| b.close).unwrap_or(0.0);
    let range = (high - low).max(0.0);
    let range_pct = if low > 0.0 { (range / low) * 100.0 } else { 0.0 };
    let change_pct = if first_open > 0.0 {
        ((last_close - first_open) / first_open) * 100.0
    } else {
        0.0
    };
    (
        json!(round_dec(high, decimals)),
        json!(round_dec(low, decimals)),
        json!(round_dec(range, decimals)),
        json!(round_dec(range_pct, 2)),
        json!(round_dec(change_pct, 2)),
        matched.len(),
    )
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
            let (high, low, range, range_pct, change_pct, bars) =
                compute_window_stats(series_opt, s.start_min, s.end_min, decimals);
            json!({
                "id": s.id,
                "label": s.label,
                "kind": s.kind,
                "high": high,
                "low": low,
                "range": range,
                "rangePct": range_pct,
                "changePct": change_pct,
                "bars": bars,
            })
        })
        .collect();
    let killzone_stats: Vec<Value> = sess
        .killzones
        .iter()
        .map(|k| {
            let (high, low, range, range_pct, change_pct, bars) =
                compute_window_stats(series_opt, k.start_min, k.end_min, decimals);
            json!({
                "id": k.id,
                "label": k.label,
                "kind": k.kind,
                "high": high,
                "low": low,
                "range": range,
                "rangePct": range_pct,
                "changePct": change_pct,
                "bars": bars,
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
                    "error": msg,
                }),
                model_text: msg.into(),
                is_error: false,
            };
        }
    };

    let parsed = serde_json::to_value(&result).unwrap_or_else(|_| json!({}));
    let articles = parsed["articles"].as_array().cloned().unwrap_or_default();
    let failed_sources: Vec<Value> = parsed["sourceStatuses"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter(|s| {
                    let status = s["status"].as_str().unwrap_or("");
                    status != "success" && status != "ok"
                })
                .map(|s| {
                    json!({
                        "name": s["name"].as_str().or_else(|| s["key"].as_str()).unwrap_or("source"),
                        "status": s["error"].as_str().or_else(|| s["status"].as_str()).unwrap_or("failed"),
                    })
                })
                .collect()
        })
        .unwrap_or_default();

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
    let fail_note = if failed_sources.is_empty() {
        String::new()
    } else {
        let sample: Vec<String> = failed_sources
            .iter()
            .take(3)
            .map(|f| {
                format!(
                    "{}: {}",
                    f["name"].as_str().unwrap_or("src"),
                    f["status"].as_str().unwrap_or("err")
                )
            })
            .collect();
        format!(
            " | Nguồn lỗi: {} ({})",
            failed_sources.len(),
            sample.join(", ")
        )
    };
    let brief = if lines.is_empty() {
        format!("News ({partition}): không tìm thấy tin phù hợp.{fail_note}")
    } else {
        format!(
            "News ({partition}, {} bài){fail_note}:\n{}",
            articles.len(),
            lines.join("\n")
        )
    };

    let mut ui = parsed;
    if let Some(obj) = ui.as_object_mut() {
        obj.entry("kind").or_insert(json!("forex_web_analysis"));
        obj.insert("failedSources".into(), json!(failed_sources));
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
        assert!(out.ui_output["failedSources"].as_array().map(|a| !a.is_empty()).unwrap_or(false));
        assert!(out.model_text.contains("XAUUSD Gold breaks higher"));
    }
}
