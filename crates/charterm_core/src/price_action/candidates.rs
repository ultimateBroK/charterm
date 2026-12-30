use crate::market_structure::{analyze_ict_smc, IctSmcOptions};
use super::indicators::{
    analyze_pa_bars, compute_suite_sweeps_pa, ny_total_minutes, round_dec, to_ict_bars,
};
use super::scoring::{compute_lot_size, score_and_pick_best, to_candidate_out};
use super::types::{
    BarCandidatesEval, CandidateSetup, CloseThird, Direction, EvaluatedBarSignal, ExecModel,
    PaBacktestConfig, PaBar, PaCandidateSignalOut, PaSetupType, PaSingleSignalOut, StructureBias,
    ZoneFreshness,
};

fn analyze_candidates_for_bar(
    confirmed: &[PaBar],
    htf_slice: &[PaBar],
    cfg: &PaBacktestConfig,
    news_blocked_ms: &[f64],
    override_kz_news: Option<(bool, bool)>,
) -> Option<BarCandidatesEval> {
    if confirmed.len() < 10 {
        return None;
    }

    let ltf_pa = analyze_pa_bars(confirmed, cfg.decimals)?;
    let signal_candle = confirmed[confirmed.len() - 1];
    let prev_bar = confirmed[confirmed.len() - 2];

    let ict_ltf = to_ict_bars(confirmed);
    let ltf_smc = analyze_ict_smc(
        &ict_ltf,
        &IctSmcOptions {
            swing_length: 3,
            decimals: cfg.decimals,
            close_break: true,
            include_liquidity: true,
            include_premium_discount: true,
            fvg_mitigation_close: false,
        },
    );

    let tick_base = 10_f64.powi(-((cfg.decimals as i32) - 1));
    let atr = if ltf_pa.atr > 0.0 {
        ltf_pa.atr
    } else {
        (signal_candle.high - signal_candle.low).abs().max(1.0)
    };
    let atr_buffer = (atr * 0.15).max(round_dec(tick_base, cfg.decimals));

    // HTF bias
    let htf_bias = if htf_slice.len() >= 4 {
        let htf_swing = ((htf_slice.len() - 1) / 3).clamp(2, 5);
        let ict_htf = to_ict_bars(htf_slice);
        let htf_smc = analyze_ict_smc(
            &ict_htf,
            &IctSmcOptions {
                swing_length: htf_swing,
                decimals: cfg.decimals,
                close_break: true,
                include_liquidity: true,
                include_premium_discount: true,
                fvg_mitigation_close: false,
            },
        );
        if let Some(last_s) = htf_smc.structure.last() {
            if last_s.direction == "bull" { StructureBias::Bullish } else { StructureBias::Bearish }
        } else if let Some(htf_pa) = analyze_pa_bars(htf_slice, cfg.decimals) {
            if htf_pa.bias != StructureBias::Neutral {
                htf_pa.bias
            } else {
                traj_bias(htf_slice)
            }
        } else {
            traj_bias(htf_slice)
        }
    } else if let Some(last_s) = ltf_smc.structure.last() {
        if last_s.direction == "bull" { StructureBias::Bullish } else { StructureBias::Bearish }
    } else {
        ltf_pa.bias
    };

    let (in_kz, has_news) = if let Some((kz, news)) = override_kz_news {
        (kz, news)
    } else {
        let now_ms = signal_candle.ts_ms;
        let kz = if cfg.require_killzone {
            let ny_min = ny_total_minutes((now_ms / 1000.0).floor() as i64);
            ny_min >= 1200 || (120..300).contains(&ny_min) || (510..660).contains(&ny_min) || (810..960).contains(&ny_min)
        } else {
            true
        };
        let win_ms = 30.0 * 60_000.0;
        let news = if news_blocked_ms.is_empty() {
            false
        } else {
            let pos = news_blocked_ms.partition_point(|&t| t < now_ms - win_ms);
            pos < news_blocked_ms.len() && news_blocked_ms[pos] <= now_ms + win_ms
        };
        (kz, news)
    };

    let recent_start = confirmed.len().saturating_sub(20);
    let recent_bars = &confirmed[recent_start..];
    let recent_high = recent_bars.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
    let recent_low = recent_bars.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);

    let prior_range_slice = if confirmed.len() > 1 {
        let end = confirmed.len() - 1;
        &confirmed[end.saturating_sub(20)..end]
    } else {
        recent_bars
    };
    let prior_range_high = prior_range_slice.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
    let prior_range_low = prior_range_slice.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);

    let prior_trap_slice = if confirmed.len() > 2 {
        let end = confirmed.len() - 2;
        &confirmed[end.saturating_sub(20)..end]
    } else {
        prior_range_slice
    };
    let prior_trap_high = prior_trap_slice.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
    let prior_trap_low = prior_trap_slice.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);

    let bsl_target = ltf_smc
        .draw_on_liquidity
        .bsl
        .as_ref()
        .map(|i| i.level)
        .unwrap_or(recent_high);
    let ssl_target = ltf_smc
        .draw_on_liquidity
        .ssl
        .as_ref()
        .map(|i| i.level)
        .unwrap_or(recent_low);

    #[derive(Clone, Copy)]
    struct ZoneRef {
        top: f64,
        bottom: f64,
        index: usize,
    }
    let mut active_bull_fvgs = Vec::new();
    let mut active_bear_fvgs = Vec::new();
    for f in &ltf_smc.fvg {
        if f.inversion {
            continue;
        }
        let near = !f.mitigated
            || (signal_candle.low <= f.top + atr_buffer && signal_candle.high >= f.bottom - atr_buffer)
            || (prev_bar.low <= f.top + atr_buffer && prev_bar.high >= f.bottom - atr_buffer);
        if !near {
            continue;
        }
        let z = ZoneRef { top: f.top, bottom: f.bottom, index: f.index };
        if f.direction == "bull" {
            active_bull_fvgs.push(z);
        } else if f.direction == "bear" {
            active_bear_fvgs.push(z);
        }
    }
    let active_bull_obs: Vec<ZoneRef> = ltf_smc
        .order_blocks
        .iter()
        .filter(|o| o.status == "active" && o.direction == "bull")
        .map(|o| ZoneRef { top: o.top, bottom: o.bottom, index: o.index })
        .collect();
    let active_bear_obs: Vec<ZoneRef> = ltf_smc
        .order_blocks
        .iter()
        .filter(|o| o.status == "active" && o.direction == "bear")
        .map(|o| ZoneRef { top: o.top, bottom: o.bottom, index: o.index })
        .collect();

    let suite_sweeps = compute_suite_sweeps_pa(
        confirmed,
        cfg.ltf_swing_len,
        cfg.decimals,
        atr,
        cfg.is_intraday_tf,
    );

    let mut has_low_sweep = ltf_pa.has_sweep_low
        || ltf_smc.liquidity.iter().any(|l| l.side == "sell_side" && l.swept)
        || suite_sweeps.has_recent_low_sweep;
    let mut has_high_sweep = ltf_pa.has_sweep_high
        || ltf_smc.liquidity.iter().any(|l| l.side == "buy_side" && l.swept)
        || suite_sweeps.has_recent_high_sweep;

    let sw_slice = &confirmed[confirmed.len().saturating_sub(15)..];
    let min_sweep_depth = atr * 0.15;
    let rec_sw_start = 1usize.max(sw_slice.len().saturating_sub(5));
    if sw_slice.len() >= 4 {
        for i in 2..(sw_slice.len() - 1) {
            let b = sw_slice[i];
            if b.low <= sw_slice[i - 1].low && b.low <= sw_slice[i - 2].low && b.low <= sw_slice[i + 1].low {
                for j in i.saturating_add(1).max(rec_sw_start)..sw_slice.len() {
                    let sw = sw_slice[j];
                    let nxt = sw_slice.get(j + 1);
                    if sw.low <= b.low - min_sweep_depth
                        && (sw.close > b.low || nxt.map_or(false, |nb| nb.close > b.low))
                    {
                        has_low_sweep = true;
                    }
                }
            }
            if b.high >= sw_slice[i - 1].high && b.high >= sw_slice[i - 2].high && b.high >= sw_slice[i + 1].high {
                for j in i.saturating_add(1).max(rec_sw_start)..sw_slice.len() {
                    let sw = sw_slice[j];
                    let nxt = sw_slice.get(j + 1);
                    if sw.high >= b.high + min_sweep_depth
                        && (sw.close < b.high || nxt.map_or(false, |nb| nb.close < b.high))
                    {
                        has_high_sweep = true;
                    }
                }
            }
        }
    }

    let recent_bar_floor = confirmed.len().saturating_sub(10);
    let rec_struct_start = ltf_smc.structure.len().saturating_sub(4);
    let rec_structs = &ltf_smc.structure[rec_struct_start..];
    let mut has_bull_disp = false;
    let mut has_bear_disp = false;
    if has_low_sweep || has_high_sweep {
        let start_k = 3usize.max(sw_slice.len().saturating_sub(4));
        for k in start_k..sw_slice.len() {
            let b = sw_slice[k];
            let prev_sl = &sw_slice[k.saturating_sub(4)..k];
            let prev_h = prev_sl.iter().map(|p| p.high).fold(f64::NEG_INFINITY, f64::max);
            let prev_l = prev_sl.iter().map(|p| p.low).fold(f64::INFINITY, f64::min);
            if has_low_sweep && b.close - b.open >= atr * 0.9 && b.close > prev_h {
                has_bull_disp = true;
            }
            if has_high_sweep && b.open - b.close >= atr * 0.9 && b.close < prev_l {
                has_bear_disp = true;
            }
        }
    }
    let has_bull_mss = has_bull_disp
        || rec_structs
            .iter()
            .any(|s| s.broken_index >= recent_bar_floor && s.direction == "bull" && matches!(s.kind, "choch" | "mss" | "bos"));
    let has_bear_mss = has_bear_disp
        || rec_structs
            .iter()
            .any(|s| s.broken_index >= recent_bar_floor && s.direction == "bear" && matches!(s.kind, "choch" | "mss" | "bos"));

    let mut candidates: Vec<CandidateSetup> = Vec::with_capacity(8);
    let last_idx = confirmed.len() - 1;
    let tick_size = 10_f64.powi(-(cfg.decimals as i32));

    let measure_freshness = |zone: Option<ZoneRef>| -> ZoneFreshness {
        let Some(z) = zone else { return ZoneFreshness::TestedOnce; };
        let mut touches = 0usize;
        if z.index + 2 < confirmed.len().saturating_sub(1) {
            for b in &confirmed[(z.index + 2)..(confirmed.len() - 1)] {
                if b.low <= z.top && b.high >= z.bottom {
                    touches += 1;
                }
            }
        }
        if touches == 0 {
            ZoneFreshness::Untested
        } else if touches == 1 {
            ZoneFreshness::TestedOnce
        } else {
            ZoneFreshness::TestedMultiple
        }
    };

    // Sweep + shift/displacement zone entry: classify directly as TrendPullback (HTF-aligned)
    // or FalseBreakout (counter-HTF reversal) rather than a separate composite setup.
    let pick_zone_poi = |fvgs: &[ZoneRef], obs: &[ZoneRef]| -> (Option<ZoneRef>, Option<ZoneRef>) {
        let min_fvg_w = (atr * 0.25).max(tick_size * 3.0);
        let min_ob_w = (atr * 0.2).max(tick_size * 3.0);
        let f = fvgs.iter().rev().find(|z| {
            let age = last_idx.saturating_sub(z.index);
            let w = z.top - z.bottom;
            if age > 20 || w < min_fvg_w {
                return false;
            }
            if let Some(mb) = confirmed.get(z.index) {
                (mb.high - mb.low) >= atr * 0.75
            } else {
                true
            }
        }).copied();
        let o = obs.iter().rev().find(|z| {
            last_idx.saturating_sub(z.index) <= 20 && (z.top - z.bottom) >= min_ob_w
        }).copied();
        (f, o)
    };

    if has_low_sweep && (has_bull_mss || ltf_pa.is_displacement) {
        let (fvg, ob) = pick_zone_poi(&active_bull_fvgs, &active_bull_obs);
        if fvg.is_some() || ob.is_some() {
            let poi_bottom = fvg.map(|z| z.bottom).or_else(|| ob.map(|z| z.bottom)).unwrap_or(recent_low);
            let poi_top = fvg.map(|z| z.top).or_else(|| ob.map(|z| z.top)).unwrap_or(signal_candle.open.max(signal_candle.close));
            let entry = match cfg.exec_model {
                ExecModel::LimitCe => (poi_top + poi_bottom) / 2.0,
                ExecModel::Retest => poi_top,
                ExecModel::Confirmation => signal_candle.close,
            };
            if cfg.exec_model == ExecModel::Confirmation || entry <= signal_candle.close + atr * 0.35 {
                let sl = round_dec(poi_bottom - atr_buffer, cfg.decimals);
                let setup = if htf_bias == StructureBias::Bullish {
                    PaSetupType::TrendPullback
                } else {
                    PaSetupType::FalseBreakout
                };
                candidates.push(CandidateSetup {
                    setup,
                    direction: Direction::Buy,
                    entry_price: round_dec(entry, cfg.decimals),
                    entry_min: round_dec(entry.min(poi_bottom), cfg.decimals),
                    entry_max: round_dec(entry.max(poi_top), cfg.decimals),
                    structural_sl: sl,
                    zone_freshness: measure_freshness(fvg.or(ob)),
                    has_liq_or_dol: true,
                    ref_a: poi_bottom,
                    ref_b: poi_top,
                });
            }
        }
    }
    if has_high_sweep && (has_bear_mss || ltf_pa.is_displacement) {
        let (fvg, ob) = pick_zone_poi(&active_bear_fvgs, &active_bear_obs);
        if fvg.is_some() || ob.is_some() {
            let poi_top = fvg.map(|z| z.top).or_else(|| ob.map(|z| z.top)).unwrap_or(signal_candle.open.max(signal_candle.close));
            let poi_bottom = fvg.map(|z| z.bottom).or_else(|| ob.map(|z| z.bottom)).unwrap_or(recent_high);
            let entry = match cfg.exec_model {
                ExecModel::LimitCe => (poi_top + poi_bottom) / 2.0,
                ExecModel::Retest => poi_bottom,
                ExecModel::Confirmation => signal_candle.close,
            };
            if cfg.exec_model == ExecModel::Confirmation || entry >= signal_candle.close - atr * 0.35 {
                let sl = round_dec(poi_top + atr_buffer, cfg.decimals);
                let setup = if htf_bias == StructureBias::Bearish {
                    PaSetupType::TrendPullback
                } else {
                    PaSetupType::FalseBreakout
                };
                candidates.push(CandidateSetup {
                    setup,
                    direction: Direction::Sell,
                    entry_price: round_dec(entry, cfg.decimals),
                    entry_min: round_dec(entry.min(poi_bottom), cfg.decimals),
                    entry_max: round_dec(entry.max(poi_top), cfg.decimals),
                    structural_sl: sl,
                    zone_freshness: measure_freshness(fvg.or(ob)),
                    has_liq_or_dol: true,
                    ref_a: poi_bottom,
                    ref_b: poi_top,
                });
            }
        }
    }

    // 6.3 Liquidity Sweep Reversal
    let upper_sh = signal_candle.high - signal_candle.open.max(signal_candle.close);
    let lower_sh = signal_candle.open.min(signal_candle.close) - signal_candle.low;
    let c_range = signal_candle.high - signal_candle.low;
    let long_upper_wick = c_range > 0.0 && upper_sh >= c_range * 0.55 && signal_candle.close <= signal_candle.low + c_range * 0.45;
    let long_lower_wick = c_range > 0.0 && lower_sh >= c_range * 0.55 && signal_candle.close >= signal_candle.low + c_range * 0.55;

    if has_low_sweep
        && (long_lower_wick || ltf_pa.has_pinbar_bull)
        && !long_upper_wick
        && (signal_candle.close > signal_candle.open || ltf_pa.close_third == CloseThird::TopThird || long_lower_wick)
    {
        let sw_low = signal_candle.low.min(prev_bar.low).min(suite_sweeps.latest_low_sweep_extreme.unwrap_or(f64::INFINITY));
        let entry = match cfg.exec_model {
            ExecModel::LimitCe => sw_low + (signal_candle.open.min(signal_candle.close) - sw_low).abs() * 0.5,
            ExecModel::Retest => signal_candle.open.min(signal_candle.close),
            ExecModel::Confirmation => signal_candle.close,
        };
        let max_e = if cfg.exec_model == ExecModel::Confirmation {
            entry.max(signal_candle.high)
        } else {
            entry.max(signal_candle.open.min(signal_candle.close))
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::LiquiditySweepReversal,
            direction: Direction::Buy,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(entry.min(sw_low + atr_buffer), cfg.decimals),
            entry_max: round_dec(max_e, cfg.decimals),
            structural_sl: round_dec(sw_low - atr_buffer, cfg.decimals),
            zone_freshness: ZoneFreshness::TestedOnce,
            has_liq_or_dol: true,
            ref_a: sw_low,
            ref_b: 0.0,
        });
    }
    if has_high_sweep
        && (long_upper_wick || ltf_pa.has_pinbar_bear)
        && !long_lower_wick
        && (signal_candle.close < signal_candle.open || ltf_pa.close_third == CloseThird::BottomThird || long_upper_wick)
    {
        let sw_high = signal_candle.high.max(prev_bar.high).max(suite_sweeps.latest_high_sweep_extreme.unwrap_or(f64::NEG_INFINITY));
        let entry = match cfg.exec_model {
            ExecModel::LimitCe => sw_high - (sw_high - signal_candle.open.max(signal_candle.close)).abs() * 0.5,
            ExecModel::Retest => signal_candle.open.max(signal_candle.close),
            ExecModel::Confirmation => signal_candle.close,
        };
        let min_e = if cfg.exec_model == ExecModel::Confirmation {
            entry.min(signal_candle.low)
        } else {
            entry.min(signal_candle.open.max(signal_candle.close))
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::LiquiditySweepReversal,
            direction: Direction::Sell,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(min_e, cfg.decimals),
            entry_max: round_dec(entry.max(sw_high - atr_buffer), cfg.decimals),
            structural_sl: round_dec(sw_high + atr_buffer, cfg.decimals),
            zone_freshness: ZoneFreshness::TestedOnce,
            has_liq_or_dol: true,
            ref_a: sw_high,
            ref_b: 0.0,
        });
    }

    // 6.1 Trend Pullback
    let is_discount = ltf_smc
        .premium_discount
        .as_ref()
        .map(|pd| pd.zone == "discount")
        .unwrap_or_else(|| signal_candle.close < (recent_high + recent_low) / 2.0);
    let is_premium = ltf_smc
        .premium_discount
        .as_ref()
        .map(|pd| pd.zone == "premium")
        .unwrap_or_else(|| signal_candle.close > (recent_high + recent_low) / 2.0);
    let is_bull_candle = signal_candle.close > signal_candle.open
        && (ltf_pa.close_third == CloseThird::TopThird || ltf_pa.relative_atr >= 0.8);
    let is_bear_candle = signal_candle.close < signal_candle.open
        && (ltf_pa.close_third == CloseThird::BottomThird || ltf_pa.relative_atr >= 0.8);

    let pick_pullback_poi = |fvgs: &[ZoneRef], obs: &[ZoneRef]| -> (f64, f64, bool) {
        let max_dist = (atr * 4.0).max((signal_candle.high - signal_candle.low).abs() * 2.0);
        let is_near = |z: &&ZoneRef| {
            last_idx.saturating_sub(z.index) <= 20
                && (signal_candle.close - (z.top + z.bottom) / 2.0).abs() <= max_dist
        };
        if let Some(f) = fvgs.iter().rev().find(is_near) {
            (f.top, f.bottom, true)
        } else if let Some(o) = obs.iter().rev().find(is_near) {
            (o.top, o.bottom, false)
        } else {
            (signal_candle.high, signal_candle.low, false)
        }
    };

    if htf_bias == StructureBias::Bullish && is_discount && (is_bull_candle || ltf_pa.has_pinbar_bull) {
        let (poi_top, poi_bottom, has_fvg) = pick_pullback_poi(&active_bull_fvgs, &active_bull_obs);
        let sl = round_dec(signal_candle.low.min(prev_bar.low).min(poi_bottom) - atr_buffer, cfg.decimals);
        let entry = match cfg.exec_model {
            ExecModel::LimitCe => (poi_top + poi_bottom) / 2.0,
            ExecModel::Retest => poi_top,
            ExecModel::Confirmation => signal_candle.close,
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::TrendPullback,
            direction: Direction::Buy,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(entry.min(poi_bottom), cfg.decimals),
            entry_max: round_dec(entry.max(poi_top), cfg.decimals),
            structural_sl: sl,
            zone_freshness: if has_fvg { ZoneFreshness::Untested } else { ZoneFreshness::TestedOnce },
            has_liq_or_dol: true,
            ref_a: sl,
            ref_b: 0.0,
        });
    }
    if htf_bias == StructureBias::Bearish && is_premium && (is_bear_candle || ltf_pa.has_pinbar_bear) {
        let (poi_top, poi_bottom, has_fvg) = pick_pullback_poi(&active_bear_fvgs, &active_bear_obs);
        let sl = round_dec(signal_candle.high.max(prev_bar.high).max(poi_top) + atr_buffer, cfg.decimals);
        let entry = match cfg.exec_model {
            ExecModel::LimitCe => (poi_top + poi_bottom) / 2.0,
            ExecModel::Retest => poi_bottom,
            ExecModel::Confirmation => signal_candle.close,
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::TrendPullback,
            direction: Direction::Sell,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(entry.min(poi_bottom), cfg.decimals),
            entry_max: round_dec(entry.max(poi_top), cfg.decimals),
            structural_sl: sl,
            zone_freshness: if has_fvg { ZoneFreshness::Untested } else { ZoneFreshness::TestedOnce },
            has_liq_or_dol: true,
            ref_a: sl,
            ref_b: 0.0,
        });
    }

    // 6.5 False Breakout
    if prev_bar.low < prior_trap_low && signal_candle.close > prior_trap_low && signal_candle.close > signal_candle.open {
        let trap_low = prev_bar.low;
        let entry = match cfg.exec_model {
            ExecModel::Retest => prior_trap_low,
            ExecModel::LimitCe => (prior_trap_low + trap_low) / 2.0,
            ExecModel::Confirmation => signal_candle.close,
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::FalseBreakout,
            direction: Direction::Buy,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(entry.min(prior_trap_low), cfg.decimals),
            entry_max: round_dec(entry.max(signal_candle.close + atr_buffer * 0.3), cfg.decimals),
            structural_sl: round_dec(trap_low - atr_buffer, cfg.decimals),
            zone_freshness: ZoneFreshness::TestedOnce,
            has_liq_or_dol: true,
            ref_a: trap_low,
            ref_b: 0.0,
        });
    }
    if prev_bar.high > prior_trap_high && signal_candle.close < prior_trap_high && signal_candle.close < signal_candle.open {
        let trap_high = prev_bar.high;
        let entry = match cfg.exec_model {
            ExecModel::Retest => prior_trap_high,
            ExecModel::LimitCe => (prior_trap_high + trap_high) / 2.0,
            ExecModel::Confirmation => signal_candle.close,
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::FalseBreakout,
            direction: Direction::Sell,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(entry.min(signal_candle.close - atr_buffer * 0.3), cfg.decimals),
            entry_max: round_dec(entry.max(prior_trap_high), cfg.decimals),
            structural_sl: round_dec(trap_high + atr_buffer, cfg.decimals),
            zone_freshness: ZoneFreshness::TestedOnce,
            has_liq_or_dol: true,
            ref_a: trap_high,
            ref_b: 0.0,
        });
    }

    // 6.2 Breakout Retest
    let is_disp_bar = ltf_pa.is_displacement || (signal_candle.high - signal_candle.low) > atr * 1.2;
    if is_disp_bar && signal_candle.close > prior_range_high {
        let entry = match cfg.exec_model {
            ExecModel::Retest => prior_range_high,
            ExecModel::LimitCe => (signal_candle.close + prior_range_high) / 2.0,
            ExecModel::Confirmation => signal_candle.close,
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::BreakoutRetest,
            direction: Direction::Buy,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(prior_range_high, cfg.decimals),
            entry_max: round_dec(entry.max(signal_candle.high), cfg.decimals),
            structural_sl: round_dec(prior_range_high - atr * 1.1, cfg.decimals),
            zone_freshness: ZoneFreshness::Untested,
            has_liq_or_dol: true,
            ref_a: prior_range_high,
            ref_b: 0.0,
        });
    }
    if is_disp_bar && signal_candle.close < prior_range_low {
        let entry = match cfg.exec_model {
            ExecModel::Retest => prior_range_low,
            ExecModel::LimitCe => (signal_candle.close + prior_range_low) / 2.0,
            ExecModel::Confirmation => signal_candle.close,
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::BreakoutRetest,
            direction: Direction::Sell,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(entry.min(signal_candle.low), cfg.decimals),
            entry_max: round_dec(prior_range_low, cfg.decimals),
            structural_sl: round_dec(prior_range_low + atr * 1.1, cfg.decimals),
            zone_freshness: ZoneFreshness::Untested,
            has_liq_or_dol: true,
            ref_a: prior_range_low,
            ref_b: 0.0,
        });
    }

    // 6.4 Range Fade
    if htf_bias == StructureBias::Neutral {
        let rh = (recent_high - recent_low).abs();
        let near_low = (signal_candle.close - recent_low).abs() < rh * 0.15;
        let near_high = (recent_high - signal_candle.close).abs() < rh * 0.15;
        if near_low && (signal_candle.close > signal_candle.open || ltf_pa.has_pinbar_bull) {
            let entry = match cfg.exec_model {
                ExecModel::Retest => recent_low,
                ExecModel::LimitCe => recent_low + atr_buffer * 0.5,
                ExecModel::Confirmation => signal_candle.close,
            };
            candidates.push(CandidateSetup {
                setup: PaSetupType::RangeFade,
                direction: Direction::Buy,
                entry_price: round_dec(entry, cfg.decimals),
                entry_min: round_dec(recent_low, cfg.decimals),
                entry_max: round_dec(entry.max(recent_low + atr_buffer * 0.5), cfg.decimals),
                structural_sl: round_dec(recent_low - atr_buffer, cfg.decimals),
                zone_freshness: ZoneFreshness::TestedOnce,
                has_liq_or_dol: false,
                ref_a: recent_low,
                ref_b: 0.0,
            });
        }
        if near_high && (signal_candle.close < signal_candle.open || ltf_pa.has_pinbar_bear) {
            let entry = match cfg.exec_model {
                ExecModel::Retest => recent_high,
                ExecModel::LimitCe => recent_high - atr_buffer * 0.5,
                ExecModel::Confirmation => signal_candle.close,
            };
            candidates.push(CandidateSetup {
                setup: PaSetupType::RangeFade,
                direction: Direction::Sell,
                entry_price: round_dec(entry, cfg.decimals),
                entry_min: round_dec(entry.min(recent_high - atr_buffer * 0.5), cfg.decimals),
                entry_max: round_dec(recent_high, cfg.decimals),
                structural_sl: round_dec(recent_high + atr_buffer, cfg.decimals),
                zone_freshness: ZoneFreshness::TestedOnce,
                has_liq_or_dol: false,
                ref_a: recent_high,
                ref_b: 0.0,
            });
        }
    }

    // Silence unused imports when dol optional isn't needed elsewhere
    let _ = (bsl_target, ssl_target);

    Some(BarCandidatesEval {
        ltf_pa,
        htf_bias,
        atr,
        in_kz,
        has_news,
        signal_candle_close: signal_candle.close,
        candidates,
    })
}

pub fn evaluate_live_pa_signal(
    confirmed: &[PaBar],
    htf_slice: &[PaBar],
    account_balance: f64,
    cfg: &PaBacktestConfig,
    in_kz: bool,
    has_news: bool,
    only_setup: Option<PaSetupType>,
) -> PaSingleSignalOut {
    let Some(eval) = analyze_candidates_for_bar(confirmed, htf_slice, cfg, &[], Some((in_kz, has_news))) else {
        return PaSingleSignalOut {
            ok: false,
            htf_bias: "neutral",
            relative_atr: 1.0,
            close_third: "middle_third",
            is_displacement: false,
            is_in_kz: in_kz,
            has_news,
            winner: None,
            alternatives: Vec::new(),
        };
    };

    let htf_bias_str = match eval.htf_bias {
        StructureBias::Bullish => "bullish",
        StructureBias::Bearish => "bearish",
        StructureBias::Neutral => "neutral",
    };
    let close_third_str = match eval.ltf_pa.close_third {
        CloseThird::TopThird => "top_third",
        CloseThird::BottomThird => "bottom_third",
        CloseThird::MiddleThird => "middle_third",
    };

    let filtered_iter = eval
        .candidates
        .iter()
        .filter(|c| only_setup.map_or(true, |target| c.setup == target));

    let best = score_and_pick_best(filtered_iter, &eval, account_balance, cfg);
    let winner = best.map(|(bc, total, grade, htf_sc, _rr, levels)| {
        to_candidate_out(bc, total, grade, htf_sc, levels, account_balance, cfg)
    });

    let mut alternatives: Vec<PaCandidateSignalOut> = Vec::new();
    if only_setup.is_none() {
        if let Some(ref w) = winner {
            let mut seen_setups: Vec<PaSetupType> = Vec::new();
            for c in &eval.candidates {
                if c.setup.as_str() == w.setup || seen_setups.contains(&c.setup) {
                    continue;
                }
                seen_setups.push(c.setup);
                if let Some((lc, ltotal, lgrade, lhtf, _lrr, llevels)) = score_and_pick_best(
                    eval.candidates.iter().filter(|x| x.setup == c.setup),
                    &eval,
                    account_balance,
                    cfg,
                ) {
                    alternatives.push(to_candidate_out(
                        lc,
                        ltotal,
                        lgrade,
                        lhtf,
                        llevels,
                        account_balance,
                        cfg,
                    ));
                }
            }
        }
    }

    PaSingleSignalOut {
        ok: true,
        htf_bias: htf_bias_str,
        relative_atr: eval.ltf_pa.relative_atr,
        close_third: close_third_str,
        is_displacement: eval.ltf_pa.is_displacement,
        is_in_kz: eval.in_kz,
        has_news: eval.has_news,
        winner,
        alternatives,
    }
}

pub(super) fn evaluate_rolling_bar(
    confirmed: &[PaBar],
    htf_slice: &[PaBar],
    account_balance: f64,
    cfg: &PaBacktestConfig,
    news_blocked_ms: &[f64],
) -> EvaluatedBarSignal {
    let mut none_sig = EvaluatedBarSignal {
        executable: false,
        grade: 'C',
        stance_buy: true,
        setup: PaSetupType::None,
        entry_price: 0.0,
        stop_loss: 0.0,
        take_profit1: 0.0,
        take_profit2: 0.0,
        rr_ratio: 0.0,
        lot_size: 0.0,
        risk_usd: (account_balance * cfg.risk_percent) / 100.0,
    };

    let Some(eval) = analyze_candidates_for_bar(confirmed, htf_slice, cfg, news_blocked_ms, None) else {
        return none_sig;
    };

    let (bc, total_score, grade, htf_score, _, levels) = match score_and_pick_best(eval.candidates.iter(), &eval, account_balance, cfg) {
        Some(b) => b,
        None => return none_sig,
    };

    let entry = bc.entry_price;
    let sl = levels.0;
    let tp1 = levels.1;
    let tp2 = levels.2;
    let entry_min = match bc.direction {
        Direction::Buy => round_dec(sl.max(bc.entry_min.min(entry)), cfg.decimals),
        Direction::Sell => round_dec(bc.entry_min.min(entry), cfg.decimals),
    };
    let entry_max = match bc.direction {
        Direction::Sell => round_dec(sl.min(bc.entry_max.max(entry)), cfg.decimals),
        Direction::Buy => round_dec(bc.entry_max.max(entry), cfg.decimals),
    };

    let sl_dist = (entry - sl).abs();
    let tp_dist = (tp1 - entry).abs();
    let actual_rr = if sl_dist > 0.0 { round_dec(tp_dist / sl_dist, 2) } else { 0.0 };
    let risk_usd = (account_balance * cfg.risk_percent) / 100.0;
    let lot_size = compute_lot_size(cfg.symbol_class, entry, sl, risk_usd);
    let current_price = eval.signal_candle_close;

    let is_a_qualified = super::scoring::qualifies_for_execution(grade, total_score, htf_score, actual_rr) && !eval.has_news;
    let mut can_execute = false;
    if is_a_qualified {
        match bc.direction {
            Direction::Buy => {
                if current_price > sl && current_price < tp1 && current_price <= entry_max + tp_dist * 0.65 {
                    can_execute = true;
                }
            }
            Direction::Sell => {
                if current_price < sl && current_price > tp1 && current_price >= entry_min - tp_dist * 0.65 {
                    can_execute = true;
                }
            }
        }
    }

    none_sig.executable = can_execute;
    none_sig.grade = grade;
    none_sig.stance_buy = bc.direction == Direction::Buy;
    none_sig.setup = bc.setup;
    none_sig.entry_price = entry;
    none_sig.stop_loss = sl;
    none_sig.take_profit1 = tp1;
    none_sig.take_profit2 = tp2;
    none_sig.rr_ratio = actual_rr;
    none_sig.lot_size = lot_size;
    none_sig.risk_usd = risk_usd;
    none_sig
}

#[inline]
pub(super) fn traj_bias(bars: &[PaBar]) -> StructureBias {
    let half = bars.len().div_ceil(2).max(1);
    let first_avg = bars[..half].iter().map(|b| b.close).sum::<f64>() / half as f64;
    let tail_start = bars.len().saturating_sub(half);
    let last_slice = &bars[tail_start..];
    let last_avg = last_slice.iter().map(|b| b.close).sum::<f64>() / last_slice.len().max(1) as f64;
    if last_avg > first_avg {
        StructureBias::Bullish
    } else if last_avg < first_avg {
        StructureBias::Bearish
    } else {
        StructureBias::Neutral
    }
}
