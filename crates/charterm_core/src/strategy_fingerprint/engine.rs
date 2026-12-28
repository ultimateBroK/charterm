use std::collections::HashMap;
use std::ffi::CString;
use std::os::raw::c_char;

use crate::ict_smc::IctBar;
use crate::price_action::round_dec;

use super::indicators::{build_bucket, extract_entry_context, SmcSliceCache};
use super::types::{
    CandlesByTfSlice, DimensionBucket, DominantStrategyIdentity, FingerprintDimensions,
    FingerprintInputPayload, OpenPositionStrategyContext, StrategyClusterSummary,
    StrategyFingerprintReport, StrategySizingDna, TradeStrategyClassification,
};
use super::windows::{
    archetype_meta, classify_exit_reason, exit_reason_label, fmt_js_num, killzone_label,
    median_sorted, mode_number, slice_bars_in_window,
};

pub fn analyze_strategy_fingerprint(
    payload: &FingerprintInputPayload,
    m1: &[IctBar],
    m5: &[IctBar],
    m15: &[IctBar],
    h1: &[IctBar],
    h4: &[IctBar],
    d1: &[IctBar],
) -> StrategyFingerprintReport {
    let dominant_symbol = payload.dominant_symbol.as_str();
    let candles = CandlesByTfSlice {
        m1,
        m5,
        m15,
        h1,
        h4,
        d1,
    };

    let mut smc_cache: SmcSliceCache = HashMap::new();
    let mut classifications: Vec<TradeStrategyClassification> =
        Vec::with_capacity(payload.history.len());
    let mut candles_matched_count = 0usize;

    for (i, t) in payload.history.iter().enumerate() {
        let open_utc_ms = t.open_time_utc_ms;
        let close_utc_ms = t.close_time_utc_ms;
        let net_pnl = round_dec(t.net_pnl, 2);
        let duration_min = t.duration_min;
        let sl_dist = if t.sl > 0.0 {
            round_dec((t.open_price - t.sl).abs(), 2)
        } else {
            0.0
        };
        let tp_dist = if t.tp > 0.0 {
            round_dec((t.tp - t.open_price).abs(), 2)
        } else {
            0.0
        };
        let planned_rr = if sl_dist > 0.0 && tp_dist > 0.0 {
            round_dec(tp_dist / sl_dist, 2)
        } else {
            0.0
        };
        let move_captured = if t.trade_type == "BUY" {
            t.close_price - t.open_price
        } else {
            t.open_price - t.close_price
        };
        let realized_rr = if sl_dist > 0.0 {
            round_dec(move_captured / sl_dist, 2)
        } else {
            0.0
        };

        let mut exec_bars = slice_bars_in_window(candles.m1, open_utc_ms, close_utc_ms, 60_000.0);
        if exec_bars.is_empty() {
            exec_bars = slice_bars_in_window(candles.m5, open_utc_ms, close_utc_ms, 300_000.0);
        }
        if exec_bars.is_empty() {
            exec_bars = slice_bars_in_window(candles.m15, open_utc_ms, close_utc_ms, 900_000.0);
        }

        let mut max_high = t.open_price.max(t.close_price);
        let mut min_low = t.open_price.min(t.close_price);
        let matched = !exec_bars.is_empty();
        if matched {
            candles_matched_count += 1;
            for b in exec_bars {
                if b.high > max_high {
                    max_high = b.high;
                }
                if b.low < min_low {
                    min_low = b.low;
                }
            }
        }
        let raw_mae = if t.trade_type == "BUY" {
            t.open_price - min_low
        } else {
            max_high - t.open_price
        };
        let raw_mfe = if t.trade_type == "BUY" {
            max_high - t.open_price
        } else {
            t.open_price - min_low
        };
        let mae = round_dec(raw_mae.max(0.0), 2);
        let mfe = round_dec(raw_mfe.max(0.0), 2);

        let exit_reason = classify_exit_reason(
            t.open_price,
            t.close_price,
            t.sl,
            t.tp,
            t.volume,
            net_pnl,
            dominant_symbol,
        );
        let ctx = extract_entry_context(
            dominant_symbol,
            &t.trade_type,
            t.open_price,
            open_utc_ms,
            &candles,
            &mut smc_cache,
        );

        let mut is_re_entry_after_loss = false;
        let mut is_stacked_with_prev = false;
        let mut most_recent_same_dir_close_ms = -1.0_f64;
        let mut most_recent_same_dir_net = 0.0_f64;

        for j in (0..i).rev() {
            let prev = &classifications[j];
            if prev.close_time_utc_ms > open_utc_ms && prev.trade_type == t.trade_type {
                is_stacked_with_prev = true;
            }
            if prev.trade_type == t.trade_type
                && prev.close_time_utc_ms <= open_utc_ms
                && prev.close_time_utc_ms > most_recent_same_dir_close_ms
            {
                most_recent_same_dir_close_ms = prev.close_time_utc_ms;
                most_recent_same_dir_net = prev.net_pnl;
            }
            if open_utc_ms - prev.open_time_utc_ms > 24.0 * 3_600_000.0 {
                break;
            }
        }
        if most_recent_same_dir_close_ms > 0.0 {
            let gap_min = (open_utc_ms - most_recent_same_dir_close_ms) / 60_000.0;
            if (0.0..=120.0).contains(&gap_min) && most_recent_same_dir_net < -0.5 {
                is_re_entry_after_loss = true;
            }
        }

        let (short_tag, label_vi, label_en) = archetype_meta(&ctx.archetype);
        classifications.push(TradeStrategyClassification {
            ticket: t.ticket,
            symbol: t.symbol.clone(),
            trade_type: t.trade_type.clone(),
            volume: t.volume,
            open_price: t.open_price,
            close_price: t.close_price,
            sl: t.sl,
            tp: t.tp,
            open_time_utc_ms: open_utc_ms,
            close_time_utc_ms: close_utc_ms,
            net_pnl,
            duration_min,
            sl_distance: sl_dist,
            tp_distance: tp_dist,
            planned_rr,
            realized_rr,
            mae,
            mfe,
            exit_reason: exit_reason.to_string(),
            session_id: ctx.session_id,
            killzone_id: ctx.killzone_id,
            h4_bias: ctx.h4_bias,
            h1_bias: ctx.h1_bias,
            m15_bias: ctx.m15_bias,
            aligned_h1: ctx.aligned_h1,
            aligned_h4: ctx.aligned_h4,
            pd_zone: ctx.pd_zone,
            pd_position: ctx.pd_position,
            near_pdhl: ctx.near_pdhl,
            matched_zones: ctx.matched_zones,
            candlestick_triggers: ctx.candlestick_triggers,
            archetype: ctx.archetype,
            archetype_short_tag: short_tag.to_string(),
            archetype_label_vi: label_vi.to_string(),
            archetype_label_en: label_en.to_string(),
            confidence: ctx.confidence,
            is_re_entry_after_loss,
            is_stacked_with_prev,
            candle_matched: matched,
        });
    }

    let mut open_positions: Vec<OpenPositionStrategyContext> =
        Vec::with_capacity(payload.positions.len());
    for p in &payload.positions {
        let sl_dist = if p.sl > 0.0 {
            round_dec((p.open_price - p.sl).abs(), 2)
        } else {
            0.0
        };
        let tp_dist = if p.tp > 0.0 {
            round_dec((p.tp - p.open_price).abs(), 2)
        } else {
            0.0
        };
        let planned_rr = if sl_dist > 0.0 && tp_dist > 0.0 {
            round_dec(tp_dist / sl_dist, 2)
        } else {
            0.0
        };
        let ctx = extract_entry_context(
            dominant_symbol,
            &p.trade_type,
            p.open_price,
            p.open_time_utc_ms,
            &candles,
            &mut smc_cache,
        );
        let (_short_tag, label_vi, label_en) = archetype_meta(&ctx.archetype);
        open_positions.push(OpenPositionStrategyContext {
            ticket: p.ticket,
            symbol: p.symbol.clone(),
            trade_type: p.trade_type.clone(),
            volume: p.volume,
            open_price: p.open_price,
            current_price: p.current_price,
            sl: p.sl,
            tp: p.tp,
            open_time_utc_ms: p.open_time_utc_ms,
            sl_distance: sl_dist,
            tp_distance: tp_dist,
            planned_rr,
            floating_profit: p.floating_profit,
            session_id: ctx.session_id,
            killzone_id: ctx.killzone_id,
            h4_bias: ctx.h4_bias,
            h1_bias: ctx.h1_bias,
            m15_bias: ctx.m15_bias,
            aligned_h1: ctx.aligned_h1,
            aligned_h4: ctx.aligned_h4,
            archetype: ctx.archetype,
            archetype_label_vi: label_vi.to_string(),
            archetype_label_en: label_en.to_string(),
            matched_zones: ctx.matched_zones,
        });
    }

    let mut arch_order: Vec<String> = Vec::new();
    let mut by_arch: HashMap<String, Vec<usize>> = HashMap::new();
    for (idx, c) in classifications.iter().enumerate() {
        if !by_arch.contains_key(&c.archetype) {
            arch_order.push(c.archetype.clone());
        }
        by_arch.entry(c.archetype.clone()).or_default().push(idx);
    }

    let mut clusters: Vec<StrategyClusterSummary> = arch_order
        .into_iter()
        .map(|archetype| {
            let idxs = &by_arch[&archetype];
            let (short_tag, label_vi, label_en) = archetype_meta(&archetype);
            let mut wins = 0usize;
            let mut losses = 0usize;
            let mut gross_win = 0.0;
            let mut gross_loss = 0.0;
            let mut sum_planned = 0.0;
            let mut cnt_planned = 0usize;
            let mut sum_realized = 0.0;
            let mut cnt_realized = 0usize;
            let mut sum_dur = 0.0;
            let mut sum_mae = 0.0;
            let mut sum_mfe = 0.0;

            for &idx in idxs {
                let item = &classifications[idx];
                if item.net_pnl > 0.01 {
                    wins += 1;
                    gross_win += item.net_pnl;
                } else if item.net_pnl < -0.01 {
                    losses += 1;
                    gross_loss += item.net_pnl.abs();
                }
                if item.planned_rr > 0.0 && item.planned_rr <= 15.0 {
                    sum_planned += item.planned_rr;
                    cnt_planned += 1;
                }
                if item.realized_rr.abs() <= 15.0 {
                    sum_realized += item.realized_rr;
                    cnt_realized += 1;
                }
                sum_dur += item.duration_min;
                sum_mae += item.mae;
                sum_mfe += item.mfe;
            }
            let n = idxs.len();
            let total_cls = classifications.len().max(1);
            StrategyClusterSummary {
                archetype,
                short_tag: short_tag.to_string(),
                label_vi: label_vi.to_string(),
                label_en: label_en.to_string(),
                count: n,
                share_pct: round_dec((n as f64 / total_cls as f64) * 100.0, 1),
                wins,
                losses,
                win_rate: round_dec((wins as f64 / n.max(1) as f64) * 100.0, 1),
                net_pnl: round_dec(gross_win - gross_loss, 2),
                profit_factor: if gross_loss > 0.0 {
                    round_dec(gross_win / gross_loss, 2)
                } else if gross_win > 0.0 {
                    99.99
                } else {
                    0.0
                },
                avg_planned_rr: round_dec(sum_planned / cnt_planned.max(1) as f64, 2),
                avg_realized_rr: round_dec(sum_realized / cnt_realized.max(1) as f64, 2),
                avg_duration_min: (sum_dur / n.max(1) as f64).round() as i64,
                avg_mae: round_dec(sum_mae / n.max(1) as f64, 2),
                avg_mfe: round_dec(sum_mfe / n.max(1) as f64, 2),
            }
        })
        .collect();

    clusters.sort_by(|a, b| {
        b.count
            .cmp(&a.count)
            .then_with(|| b.net_pnl.total_cmp(&a.net_pnl))
    });

    // Sizing & Risk DNA
    let lots: Vec<f64> = classifications
        .iter()
        .filter(|c| c.volume > 0.0)
        .map(|c| c.volume)
        .collect();
    let dominant_lot = mode_number(&lots);
    let lot_tol = if dominant_lot > 0.0 && dominant_lot < 0.1 {
        (dominant_lot * 0.1).max(0.0002)
    } else {
        0.005
    };
    let fixed_lot_count = lots
        .iter()
        .filter(|&&l| (l - dominant_lot).abs() < lot_tol)
        .count();

    let sl_dists: Vec<f64> = classifications
        .iter()
        .filter(|c| c.sl_distance > 0.0)
        .map(|c| c.sl_distance)
        .collect();
    let tp_dists: Vec<f64> = classifications
        .iter()
        .filter(|c| c.tp_distance > 0.0)
        .map(|c| c.tp_distance)
        .collect();
    let planned_rrs: Vec<f64> = classifications
        .iter()
        .filter(|c| c.planned_rr > 0.0 && c.planned_rr < 20.0)
        .map(|c| c.planned_rr)
        .collect();

    let median_sl_distance = round_dec(median_sorted(&sl_dists), 2);
    let median_tp_distance = round_dec(median_sorted(&tp_dists), 2);
    let median_planned_rr = round_dec(median_sorted(&planned_rrs), 2);
    let fixed_sl_count = sl_dists
        .iter()
        .filter(|&&s| (s - median_sl_distance).abs() <= 1.2)
        .count();

    let mut re_entries: Vec<&TradeStrategyClassification> = Vec::new();
    let mut fresh_entries: Vec<&TradeStrategyClassification> = Vec::new();
    let mut trailing_or_be_count = 0usize;
    let mut stacked_count = 0usize;
    let mut losers_reached_one_r_count = 0usize;
    let mut re_entry_pnl_sum = 0.0;
    let mut fresh_entry_pnl_sum = 0.0;

    for c in &classifications {
        if c.exit_reason == "TRAILING_OR_BE" {
            trailing_or_be_count += 1;
        }
        if c.is_stacked_with_prev {
            stacked_count += 1;
        }
        if c.net_pnl < 0.0 && c.sl_distance > 0.0 && c.mfe >= c.sl_distance {
            losers_reached_one_r_count += 1;
        }
        if c.is_re_entry_after_loss {
            re_entries.push(c);
            re_entry_pnl_sum += c.net_pnl;
        } else {
            fresh_entries.push(c);
            fresh_entry_pnl_sum += c.net_pnl;
        }
    }

    let dom_count = if payload.dominant_symbol_count > 0 {
        payload.dominant_symbol_count
    } else {
        classifications.len()
    };
    let sizing_dna = StrategySizingDna {
        dominant_symbol: dominant_symbol.to_string(),
        single_symbol_pct: round_dec(
            (dom_count as f64 / payload.total_history_count.max(1) as f64) * 100.0,
            1,
        ),
        dominant_lot,
        fixed_lot_pct: round_dec((fixed_lot_count as f64 / lots.len().max(1) as f64) * 100.0, 1),
        median_sl_distance,
        median_tp_distance,
        median_planned_rr,
        fixed_sl_pct: round_dec(
            (fixed_sl_count as f64 / sl_dists.len().max(1) as f64) * 100.0,
            1,
        ),
        trailing_or_be_count,
        re_entry_after_loss_count: re_entries.len(),
        re_entry_net_pnl: round_dec(re_entry_pnl_sum, 2),
        fresh_entry_net_pnl: round_dec(fresh_entry_pnl_sum, 2),
        stacked_count,
        losers_reached_one_r_count,
    };

    // Dimensions
    let mut kz_order: Vec<String> = Vec::new();
    let mut kz_map: HashMap<String, Vec<&TradeStrategyClassification>> = HashMap::new();
    for c in &classifications {
        if !kz_map.contains_key(&c.killzone_id) {
            kz_order.push(c.killzone_id.clone());
        }
        kz_map.entry(c.killzone_id.clone()).or_default().push(c);
    }
    let mut by_killzone: Vec<DimensionBucket> = kz_order
        .into_iter()
        .map(|key| {
            let (vi, en) = killzone_label(&key);
            let label_vi = if vi.is_empty() { key.clone() } else { vi.to_string() };
            let label_en = if en.is_empty() { key.clone() } else { en.to_string() };
            build_bucket(key.clone(), label_vi, label_en, &kz_map[&key])
        })
        .collect();
    by_killzone.sort_by(|a, b| b.net_pnl.total_cmp(&a.net_pnl));

    let aligned_items: Vec<&TradeStrategyClassification> =
        classifications.iter().filter(|c| c.aligned_h1).collect();
    let counter_items: Vec<&TradeStrategyClassification> =
        classifications.iter().filter(|c| !c.aligned_h1).collect();
    let by_h1_alignment = vec![
        build_bucket(
            "aligned".to_string(),
            "Thuận cấu trúc H1".to_string(),
            "Aligned with H1".to_string(),
            &aligned_items,
        ),
        build_bucket(
            "counter".to_string(),
            "Ngược cấu trúc H1".to_string(),
            "Counter H1".to_string(),
            &counter_items,
        ),
    ];

    let sell_items: Vec<&TradeStrategyClassification> = classifications
        .iter()
        .filter(|c| c.trade_type == "SELL")
        .collect();
    let buy_items: Vec<&TradeStrategyClassification> = classifications
        .iter()
        .filter(|c| c.trade_type == "BUY")
        .collect();
    let by_direction = vec![
        build_bucket(
            "SELL".to_string(),
            "SELL (Short)".to_string(),
            "SELL (Short)".to_string(),
            &sell_items,
        ),
        build_bucket(
            "BUY".to_string(),
            "BUY (Long)".to_string(),
            "BUY (Long)".to_string(),
            &buy_items,
        ),
    ];

    let mut exit_order: Vec<String> = Vec::new();
    let mut exit_map: HashMap<String, Vec<&TradeStrategyClassification>> = HashMap::new();
    for c in &classifications {
        if !exit_map.contains_key(&c.exit_reason) {
            exit_order.push(c.exit_reason.clone());
        }
        exit_map.entry(c.exit_reason.clone()).or_default().push(c);
    }
    let mut by_exit_reason: Vec<DimensionBucket> = exit_order
        .into_iter()
        .map(|key| {
            let (vi, en) = exit_reason_label(&key);
            build_bucket(
                key.clone(),
                vi.to_string(),
                en.to_string(),
                &exit_map[&key],
            )
        })
        .collect();
    by_exit_reason.sort_by(|a, b| b.trades.cmp(&a.trades));

    let by_entry_type = vec![
        build_bucket(
            "fresh".to_string(),
            "Lệnh mới (Fresh Setup)".to_string(),
            "Fresh Setup".to_string(),
            &fresh_entries,
        ),
        build_bucket(
            "reentry".to_string(),
            "Vào lại sau SL (<2h)".to_string(),
            "Re-entry Post-SL (<2h)".to_string(),
            &re_entries,
        ),
    ];

    let mut gross_win = 0.0;
    let mut gross_loss = 0.0;
    let mut total_wins = 0usize;
    for c in &classifications {
        if c.net_pnl > 0.01 {
            total_wins += 1;
            gross_win += c.net_pnl;
        } else if c.net_pnl < -0.01 {
            gross_loss += c.net_pnl.abs();
        }
    }
    let net_pnl = round_dec(gross_win - gross_loss, 2);
    let win_rate = round_dec(
        (total_wins as f64 / classifications.len().max(1) as f64) * 100.0,
        1,
    );
    let profit_factor = if gross_loss > 0.0 {
        round_dec(gross_win / gross_loss, 2)
    } else if gross_win > 0.0 {
        99.99
    } else {
        0.0
    };

    // Dominant Strategy Identity
    let non_empty: Vec<&StrategyClusterSummary> = clusters
        .iter()
        .filter(|c| c.archetype != "unclassified")
        .collect();
    let top = non_empty.first().copied().or_else(|| clusters.first());
    let second = non_empty.get(1).copied();

    let with_h1 = &by_h1_alignment[0];
    let counter_h1 = &by_h1_alignment[1];
    let sell_bucket = &by_direction[0];
    let buy_bucket = &by_direction[1];

    let is_asymmetric_rr = sizing_dna.median_planned_rr >= 2.0;
    let is_fixed_risk = sizing_dna.fixed_sl_pct >= 65.0 && sizing_dna.fixed_lot_pct >= 70.0;
    let best_kz = by_killzone.first();

    let h1_edge_vi = if with_h1.net_pnl > counter_h1.net_pnl + 100.0 {
        format!(
            "có lợi thế rõ rệt khi thuận cấu trúc H1 ({}${} vs ngược H1 ${})",
            if with_h1.net_pnl >= 0.0 { "+" } else { "" },
            fmt_js_num(with_h1.net_pnl),
            fmt_js_num(counter_h1.net_pnl)
        )
    } else {
        "đánh hai chiều quanh cấu trúc H1".to_string()
    };
    let h1_edge_en = if with_h1.net_pnl > counter_h1.net_pnl + 100.0 {
        format!(
            "strong edge when aligned with H1 structure ({}${} vs counter-H1 ${})",
            if with_h1.net_pnl >= 0.0 { "+" } else { "" },
            fmt_js_num(with_h1.net_pnl),
            fmt_js_num(counter_h1.net_pnl)
        )
    } else {
        "trading both sides around H1 structure".to_string()
    };

    let dir_bias_vi = if sell_bucket.trades as f64 >= buy_bucket.trades as f64 * 1.6 {
        format!(
            "thiên hướng Short ({}/{} lệnh SELL)",
            sell_bucket.trades,
            sell_bucket.trades + buy_bucket.trades
        )
    } else if buy_bucket.trades as f64 >= sell_bucket.trades as f64 * 1.6 {
        format!(
            "thiên hướng Long ({}/{} lệnh BUY)",
            buy_bucket.trades,
            sell_bucket.trades + buy_bucket.trades
        )
    } else {
        "giao dịch cân bằng cả BUY và SELL".to_string()
    };
    let dir_bias_en = if sell_bucket.trades as f64 >= buy_bucket.trades as f64 * 1.6 {
        format!(
            "short-biased ({}/{} SELL)",
            sell_bucket.trades,
            sell_bucket.trades + buy_bucket.trades
        )
    } else if buy_bucket.trades as f64 >= sell_bucket.trades as f64 * 1.6 {
        format!(
            "long-biased ({}/{} BUY)",
            buy_bucket.trades,
            sell_bucket.trades + buy_bucket.trades
        )
    } else {
        "balanced long/short execution".to_string()
    };

    let rr_label = if is_asymmetric_rr {
        format!("Asymmetric 1:{:.1} Intraday", sizing_dna.median_planned_rr)
    } else if sizing_dna.median_planned_rr > 0.0 {
        format!("Intraday {:.1}R", sizing_dna.median_planned_rr)
    } else {
        "Intraday Execution".to_string()
    };

    let top_arch = top
        .map(|c| c.archetype.as_str())
        .unwrap_or("liquidity_sweep_reversal");
    let (top_tag, arch_short_vi, arch_short_en) = archetype_meta(top_arch);
    let second_part = match second {
        Some(s) => format!(" + {}", archetype_meta(&s.archetype).0),
        None => String::new(),
    };
    let risk_frag_vi = if is_fixed_risk {
        format!(
            "quản trị rủi ro cố định ({}L · SL ${} · TP ${})",
            fmt_js_num(sizing_dna.dominant_lot),
            fmt_js_num(sizing_dna.median_sl_distance),
            fmt_js_num(sizing_dna.median_tp_distance)
        )
    } else {
        "khối lượng linh hoạt".to_string()
    };
    let risk_frag_en = if is_fixed_risk {
        format!(
            "fixed risk bracket ({}L · SL ${} · TP ${})",
            fmt_js_num(sizing_dna.dominant_lot),
            fmt_js_num(sizing_dna.median_sl_distance),
            fmt_js_num(sizing_dna.median_tp_distance)
        )
    } else {
        "variable sizing".to_string()
    };
    let kz_suffix_vi = match best_kz {
        Some(k) => format!(", phiên hiệu quả nhất: {}", k.label_vi),
        None => String::new(),
    };
    let kz_suffix_en = match best_kz {
        Some(k) => format!(", best window: {}", k.label_en),
        None => String::new(),
    };
    let dom_confidence = match top {
        Some(t) => ((t.share_pct + 45.0).round() as i64).clamp(55, 95) as u32,
        None => 55,
    };

    let dominant_strategy = DominantStrategyIdentity {
        archetype: top_arch.to_string(),
        style_code: format!(
            "{}_{}_{}",
            top_tag.to_uppercase(),
            if is_fixed_risk { "FIXED_RISK" } else { "DYNAMIC" },
            if is_asymmetric_rr {
                "HIGH_RR"
            } else if sizing_dna.median_planned_rr > 0.0 {
                "SCALP"
            } else {
                "NO_SLTP"
            }
        ),
        title_vi: format!("{}{} ({})", arch_short_vi, second_part, rr_label),
        title_en: format!("{}{} ({})", arch_short_en, second_part, rr_label),
        subtitle_vi: format!(
            "Chuyên {} ({}%), {}, {}, win rate {}%, {}{}.",
            sizing_dna.dominant_symbol,
            fmt_js_num(sizing_dna.single_symbol_pct),
            dir_bias_vi,
            risk_frag_vi,
            fmt_js_num(win_rate),
            h1_edge_vi,
            kz_suffix_vi
        ),
        subtitle_en: format!(
            "{} specialist ({}%), {}, {}, {}% win rate, {}{}.",
            sizing_dna.dominant_symbol,
            fmt_js_num(sizing_dna.single_symbol_pct),
            dir_bias_en,
            risk_frag_en,
            fmt_js_num(win_rate),
            h1_edge_en,
            kz_suffix_en
        ),
        confidence: dom_confidence,
    };

    // Strengths & Leaks
    let mut strengths_vi: Vec<String> = Vec::new();
    let mut strengths_en: Vec<String> = Vec::new();
    let mut leaks_vi: Vec<String> = Vec::new();
    let mut leaks_en: Vec<String> = Vec::new();

    if sizing_dna.fixed_lot_pct >= 70.0 && sizing_dna.fixed_sl_pct >= 65.0 {
        strengths_vi.push(format!(
            "Kỷ luật quản trị vốn cực cao: {}% lệnh dùng lot cố định {}L và {}% đặt SL cứng ~${} (tỷ lệ R:R kế hoạch 1:{}).",
            fmt_js_num(sizing_dna.fixed_lot_pct),
            fmt_js_num(sizing_dna.dominant_lot),
            fmt_js_num(sizing_dna.fixed_sl_pct),
            fmt_js_num(sizing_dna.median_sl_distance),
            fmt_js_num(sizing_dna.median_planned_rr)
        ));
        strengths_en.push(format!(
            "High sizing discipline: {}% fixed {}L volume and {}% fixed ~${} SL (planned 1:{} R:R).",
            fmt_js_num(sizing_dna.fixed_lot_pct),
            fmt_js_num(sizing_dna.dominant_lot),
            fmt_js_num(sizing_dna.fixed_sl_pct),
            fmt_js_num(sizing_dna.median_sl_distance),
            fmt_js_num(sizing_dna.median_planned_rr)
        ));
    }

    let fmt_signed_usd = |v: f64| -> String {
        if v < 0.0 {
            format!("-${}", fmt_js_num(v.abs()))
        } else {
            format!("+${}", fmt_js_num(v))
        }
    };
    let fmt_signed_usd_2 = |v: f64| -> String {
        if v < 0.0 {
            format!("-${:.2}", v.abs())
        } else {
            format!("+${:.2}", v)
        }
    };

    if with_h1.net_pnl > 0.0 && counter_h1.net_pnl < 0.0 {
        strengths_vi.push(format!(
            "Lợi thế rõ ràng khi đánh thuận cấu trúc H1: {} lệnh thuận H1 tạo ra {} (PF {}).",
            with_h1.trades,
            fmt_signed_usd(with_h1.net_pnl),
            fmt_js_num(with_h1.profit_factor)
        ));
        strengths_en.push(format!(
            "Clear H1 structure edge: {} H1-aligned trades generated {} (PF {}).",
            with_h1.trades,
            fmt_signed_usd(with_h1.net_pnl),
            fmt_js_num(with_h1.profit_factor)
        ));
        leaks_vi.push(format!(
            "Rò rỉ từ lệnh ngược H1: {} lệnh ngược cấu trúc H1 đang âm {} (Winrate {}%).",
            counter_h1.trades,
            fmt_signed_usd(counter_h1.net_pnl),
            fmt_js_num(counter_h1.win_rate)
        ));
        leaks_en.push(format!(
            "Counter-H1 drag: {} counter-H1 trades netted {} ({}% WR).",
            counter_h1.trades,
            fmt_signed_usd(counter_h1.net_pnl),
            fmt_js_num(counter_h1.win_rate)
        ));
    }

    if re_entries.len() >= 3 {
        if sizing_dna.re_entry_net_pnl < 0.0 {
            leaks_vi.push(format!(
                "Thói quen \"bắn đúp\" sau SL: {} lệnh vào lại cùng chiều trong 2h sau lệnh thua làm mất ${:.2}, trong khi lệnh mới (Fresh) đạt {}.",
                re_entries.len(),
                sizing_dna.re_entry_net_pnl.abs(),
                fmt_signed_usd_2(sizing_dna.fresh_entry_net_pnl)
            ));
            leaks_en.push(format!(
                "Post-SL re-entry leak: {} same-direction re-entries within 2h after a loss cost ${:.2}, while fresh setups netted {}.",
                re_entries.len(),
                sizing_dna.re_entry_net_pnl.abs(),
                fmt_signed_usd_2(sizing_dna.fresh_entry_net_pnl)
            ));
        } else if sizing_dna.re_entry_net_pnl > 50.0 {
            strengths_vi.push(format!(
                "Kỹ năng \"Sniper Re-entry\" hiệu quả: {} lệnh vào lại sau khi bị quét SL (<2h) đạt Net {} (cao hơn nhóm lệnh mới {}).",
                re_entries.len(),
                fmt_signed_usd_2(sizing_dna.re_entry_net_pnl),
                fmt_signed_usd_2(sizing_dna.fresh_entry_net_pnl)
            ));
            strengths_en.push(format!(
                "Effective Second-Chance Re-entries: {} post-SL re-entries (<2h) netted {} (outperforming fresh setups at {}).",
                re_entries.len(),
                fmt_signed_usd_2(sizing_dna.re_entry_net_pnl),
                fmt_signed_usd_2(sizing_dna.fresh_entry_net_pnl)
            ));
        }
    }

    if losers_reached_one_r_count >= 3 {
        leaks_vi.push(format!(
            "Có {} lệnh thua từng chạy đúng hướng >= +1R (MFE >= SL ${}) nhưng không dời BE/chốt bớt nên quay đầu dính SL.",
            losers_reached_one_r_count,
            fmt_js_num(sizing_dna.median_sl_distance)
        ));
        leaks_en.push(format!(
            "{} losing trades reached >= +1R unrealized profit (MFE >= ${} SL) before reversing to a loss.",
            losers_reached_one_r_count,
            fmt_js_num(sizing_dna.median_sl_distance)
        ));
    }

    if let Some(worst_kz) = by_killzone.last() {
        if worst_kz.net_pnl < -40.0 {
            leaks_vi.push(format!(
                "Khung giờ rò rỉ nặng nhất là {}: {} lệnh, Net {} (WR {}%).",
                worst_kz.label_vi,
                worst_kz.trades,
                fmt_signed_usd(worst_kz.net_pnl),
                fmt_js_num(worst_kz.win_rate)
            ));
            leaks_en.push(format!(
                "Weakest timing window is {}: {} trades, Net {} ({}% WR).",
                worst_kz.label_en,
                worst_kz.trades,
                fmt_signed_usd(worst_kz.net_pnl),
                fmt_js_num(worst_kz.win_rate)
            ));
        }
    }

    StrategyFingerprintReport {
        symbol: dominant_symbol.to_string(),
        broker_offset_hours: payload.broker_offset_hours,
        total_trades: classifications.len(),
        candles_matched_count,
        net_pnl,
        win_rate,
        profit_factor,
        dominant_strategy,
        sizing_dna,
        clusters,
        dimensions: FingerprintDimensions {
            by_killzone,
            by_h1_alignment,
            by_direction,
            by_exit_reason,
            by_entry_type,
        },
        strengths_vi,
        strengths_en,
        leaks_vi,
        leaks_en,
        open_positions,
        trades: classifications,
    }
}

fn decode_ict_bars_range(flat: &[f64], start_bar: usize, bar_count: usize) -> Result<Vec<IctBar>, String> {
    if bar_count == 0 {
        return Ok(Vec::new());
    }
    let start_f64 = start_bar * 6;
    let end_f64 = start_f64 + bar_count * 6;
    if end_f64 > flat.len() {
        return Err("Packed bars slice out of bounds".to_string());
    }
    let mut out = Vec::with_capacity(bar_count);
    for (idx, chunk) in flat[start_f64..end_f64].chunks_exact(6).enumerate() {
        let time = chunk[0];
        let open = chunk[1];
        let high = chunk[2];
        let low = chunk[3];
        let close = chunk[4];
        let volume = chunk[5];
        if !open.is_finite() || !high.is_finite() || !low.is_finite() || !close.is_finite() {
            return Err(format!("Bar {} contains non-finite OHLC value", idx));
        }
        out.push(IctBar {
            timestamp: if time.is_finite() { time } else { idx as f64 },
            open,
            high,
            low,
            close,
            volume: if volume.is_finite() { Some(volume) } else { None },
        });
    }
    Ok(out)
}

#[no_mangle]
pub unsafe extern "C" fn charterm_strategy_fingerprint_binary(
    bars_ptr: *const f64,
    counts_ptr: *const usize,
    input_ptr: *const u8,
    input_len: usize,
) -> *mut c_char {
    let err = |msg: &str| -> *mut c_char {
        let escaped = msg.replace('\\', "\\\\").replace('"', "\\\"");
        let s = format!("{{\"error\":\"{}\"}}", escaped);
        CString::new(s).unwrap_or_default().into_raw()
    };

    if counts_ptr.is_null() || input_ptr.is_null() || input_len == 0 {
        return err("Missing counts or payload");
    }
    let counts = std::slice::from_raw_parts(counts_ptr, 6);
    let Some(total_bars) = counts.iter().try_fold(0usize, |acc, &c| acc.checked_add(c)) else {
        return err("Bar count sum overflow");
    };
    let flat = if total_bars > 0 {
        if bars_ptr.is_null() {
            return err("Null bars pointer with non-zero counts");
        }
        let Some(total_f64) = total_bars.checked_mul(6) else {
            return err("Total bars buffer overflow");
        };
        if total_f64
            .checked_mul(std::mem::size_of::<f64>())
            .is_none_or(|bytes| bytes > isize::MAX as usize)
        {
            return err("Fingerprint bar buffer exceeds addressable limit");
        }
        std::slice::from_raw_parts(bars_ptr, total_f64)
    } else {
        &[]
    };

    let payload_slice = std::slice::from_raw_parts(input_ptr, input_len);
    let payload: FingerprintInputPayload = match serde_json::from_slice(payload_slice) {
        Ok(p) => p,
        Err(e) => return err(&format!("Invalid fingerprint payload JSON: {}", e)),
    };

    let mut offset = 0usize;
    let m1 = match decode_ict_bars_range(flat, offset, counts[0]) {
        Ok(v) => v,
        Err(e) => return err(&e),
    };
    offset += counts[0];
    let m5 = match decode_ict_bars_range(flat, offset, counts[1]) {
        Ok(v) => v,
        Err(e) => return err(&e),
    };
    offset += counts[1];
    let m15 = match decode_ict_bars_range(flat, offset, counts[2]) {
        Ok(v) => v,
        Err(e) => return err(&e),
    };
    offset += counts[2];
    let h1 = match decode_ict_bars_range(flat, offset, counts[3]) {
        Ok(v) => v,
        Err(e) => return err(&e),
    };
    offset += counts[3];
    let h4 = match decode_ict_bars_range(flat, offset, counts[4]) {
        Ok(v) => v,
        Err(e) => return err(&e),
    };
    offset += counts[4];
    let d1 = match decode_ict_bars_range(flat, offset, counts[5]) {
        Ok(v) => v,
        Err(e) => return err(&e),
    };

    let report = analyze_strategy_fingerprint(&payload, &m1, &m5, &m15, &h1, &h4, &d1);
    match serde_json::to_string(&report) {
        Ok(json) => match CString::new(json) {
            Ok(cstr) => cstr.into_raw(),
            Err(_) => err("Nul byte in serialized fingerprint report"),
        },
        Err(e) => err(&format!("Failed to serialize fingerprint report: {}", e)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn handles_empty_history() {
        let payload = FingerprintInputPayload {
            dominant_symbol: "XAUUSD".to_string(),
            total_history_count: 0,
            dominant_symbol_count: 0,
            broker_offset_hours: 2.0,
            history: vec![],
            positions: vec![],
        };
        let rpt = analyze_strategy_fingerprint(&payload, &[], &[], &[], &[], &[], &[]);
        assert_eq!(rpt.total_trades, 0);
        assert_eq!(rpt.net_pnl, 0.0);
        assert!(rpt.clusters.is_empty());
    }
}
