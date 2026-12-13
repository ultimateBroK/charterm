use std::collections::HashMap;
use super::candidates::evaluate_rolling_bar;
use super::indicators::{classify_session_utc, round_dec};
use super::types::{
    ExecModel, PaBacktestConfig, PaBacktestResultOut, PaBacktestTradeOut, PaBar,
    PaEquityPointOut, PaGradeDistOut, PaSetupStatOut, PaSetupType,
};

pub fn run_pa_backtest(
    ltf_bars: &[PaBar],
    htf_bars: &[PaBar],
    cfg: &PaBacktestConfig,
    news_blocked_ms: &[f64],
) -> PaBacktestResultOut {
    let half_spread = cfg.spread_points / 2.0;
    let slippage = cfg.slippage_points;
    let min_win = cfg.min_window_size.max(15);

    struct PaSimState {
        cur_balance: f64,
        peak_balance: f64,
        max_dd_usd: f64,
        max_dd_pct: f64,
        trades: Vec<PaBacktestTradeOut>,
        equity_curve: Vec<PaEquityPointOut>,
    }

    struct ActivePos {
        id: usize,
        setup: PaSetupType,
        is_buy: bool,
        entry_idx: usize,
        entry_ts: f64,
        entry_price: f64,
        sl: f64,
        active_sl: f64,
        tp1: f64,
        tp2: f64,
        planned_rr: f64,
        lot_size: f64,
        risk_usd: f64,
        max_adv: f64,
        max_fav: f64,
        init_risk_dist: f64,
        tp1_hit: bool,
        tp1_hit_idx: isize,
        tp1_locked_r: f64,
        be_early_moved: bool,
    }

    #[derive(Clone, Copy)]
    struct PendingOrder {
        limit_price: f64,
        sl: f64,
        tp1: f64,
        tp2: f64,
        planned_rr: f64,
        lot_size: f64,
        risk_usd: f64,
        setup: PaSetupType,
        is_buy: bool,
        created_idx: usize,
    }

    impl PaSimState {
        fn finalize(&mut self, pos: &ActivePos, exit_idx: usize, exit_ts: f64, exit_px: f64, reason: &'static str, pnl_r: f64) {
            let clean_r = round_dec(pnl_r, 3);
            let pnl_usd = round_dec(clean_r * pos.risk_usd, 2);
            self.cur_balance += pnl_usd;
            if self.cur_balance > self.peak_balance {
                self.peak_balance = self.cur_balance;
            }
            let dd_usd = self.peak_balance - self.cur_balance;
            let dd_pct = if self.peak_balance > 0.0 { (dd_usd / self.peak_balance) * 100.0 } else { 0.0 };
            self.max_dd_usd = self.max_dd_usd.max(dd_usd);
            self.max_dd_pct = self.max_dd_pct.max(dd_pct);

            let mae_pts = round_dec(pos.max_adv, 4);
            let mfe_pts = round_dec(pos.max_fav, 4);
            let safe_rd = pos.init_risk_dist.max(1e-5);
            self.trades.push(PaBacktestTradeOut {
                id: pos.id,
                setup: pos.setup.as_str(),
                direction: if pos.is_buy { "buy" } else { "sell" },
                entry_index: pos.entry_idx,
                entry_timestamp: pos.entry_ts,
                entry_price: pos.entry_price,
                stop_loss: pos.sl,
                take_profit1: pos.tp1,
                take_profit2: pos.tp2,
                planned_rr: pos.planned_rr,
                lot_size: pos.lot_size,
                risk_usd: pos.risk_usd,
                exit_index: exit_idx,
                exit_timestamp: exit_ts,
                exit_price: exit_px,
                exit_reason: reason,
                tp1_hit: pos.tp1_hit || reason == "tp2_hit" || reason == "be_after_tp1" || reason == "take_profit",
                pnl_r: clean_r,
                pnl_usd,
                mae_points: mae_pts,
                mfe_points: mfe_pts,
                initial_risk_dist: round_dec(pos.init_risk_dist, 5),
                mae_r: round_dec(mae_pts / safe_rd, 3),
                mfe_r: round_dec(mfe_pts / safe_rd, 3),
                entry_session: classify_session_utc(pos.entry_ts),
                balance_after: round_dec(self.cur_balance, 2),
                bars_held: exit_idx - pos.entry_idx,
            });
            self.equity_curve.push(PaEquityPointOut {
                timestamp: exit_ts,
                balance: round_dec(self.cur_balance, 2),
                drawdown_pct: round_dec(dd_pct, 2),
                pnl_r: clean_r,
            });
        }
    }

    let mut sim = PaSimState {
        cur_balance: cfg.initial_balance,
        peak_balance: cfg.initial_balance,
        max_dd_usd: 0.0,
        max_dd_pct: 0.0,
        trades: Vec::new(),
        equity_curve: vec![PaEquityPointOut {
            timestamp: ltf_bars.first().map(|b| b.ts_ms).unwrap_or(0.0),
            balance: cfg.initial_balance,
            drawdown_pct: 0.0,
            pnl_r: 0.0,
        }],
    };

    let (mut grade_a, mut exec_grade_a, mut grade_b, mut grade_c, mut skipped) = (0, 0, 0, 0, 0);
    let (mut pending_cnt, mut filled_cnt, mut invalidated_cnt, mut chased_cnt, mut expired_cnt) = (0, 0, 0, 0, 0);

    let mut pending: Option<PendingOrder> = None;
    let mut active: Option<ActivePos> = None;

    let mut htf_ptr = 0usize;
    for i in min_win..ltf_bars.len() {
        let bar = ltf_bars[i];

        if let Some(p) = pending {
            if i - p.created_idx > cfg.max_pending_bars {
                pending = None;
                expired_cnt += 1;
            } else if p.is_buy {
                let chase = p.limit_price + (p.tp1 - p.limit_price) * 0.65;
                if bar.open <= p.sl || (bar.high < p.limit_price && bar.low <= p.sl) {
                    pending = None;
                    invalidated_cnt += 1;
                } else if bar.low > p.limit_price && bar.high >= chase {
                    pending = None;
                    chased_cnt += 1;
                    invalidated_cnt += 1;
                } else if bar.low <= p.limit_price {
                    filled_cnt += 1;
                    let entry_px = p.limit_price + half_spread;
                    active = Some(ActivePos {
                        id: sim.trades.len() + 1,
                        setup: p.setup,
                        is_buy: true,
                        entry_idx: i,
                        entry_ts: bar.ts_ms,
                        entry_price: entry_px,
                        sl: p.sl,
                        active_sl: p.sl,
                        tp1: p.tp1,
                        tp2: p.tp2,
                        planned_rr: p.planned_rr,
                        lot_size: p.lot_size,
                        risk_usd: p.risk_usd,
                        max_adv: 0.0,
                        max_fav: 0.0,
                        init_risk_dist: (p.limit_price - p.sl).max(1e-5),
                        tp1_hit: false,
                        tp1_hit_idx: -1,
                        tp1_locked_r: 0.0,
                        be_early_moved: false,
                    });
                    pending = None;
                }
            } else {
                let chase = p.limit_price - (p.limit_price - p.tp1) * 0.65;
                if bar.open >= p.sl || (bar.low > p.limit_price && bar.high >= p.sl) {
                    pending = None;
                    invalidated_cnt += 1;
                } else if bar.high < p.limit_price && bar.low <= chase {
                    pending = None;
                    chased_cnt += 1;
                    invalidated_cnt += 1;
                } else if bar.high >= p.limit_price {
                    filled_cnt += 1;
                    let entry_px = p.limit_price - half_spread;
                    active = Some(ActivePos {
                        id: sim.trades.len() + 1,
                        setup: p.setup,
                        is_buy: false,
                        entry_idx: i,
                        entry_ts: bar.ts_ms,
                        entry_price: entry_px,
                        sl: p.sl,
                        active_sl: p.sl,
                        tp1: p.tp1,
                        tp2: p.tp2,
                        planned_rr: p.planned_rr,
                        lot_size: p.lot_size,
                        risk_usd: p.risk_usd,
                        max_adv: 0.0,
                        max_fav: 0.0,
                        init_risk_dist: (p.sl - p.limit_price).max(1e-5),
                        tp1_hit: false,
                        tp1_hit_idx: -1,
                        tp1_locked_r: 0.0,
                        be_early_moved: false,
                    });
                    pending = None;
                }
            }
        }

        if let Some(mut pos) = active.take() {
            let mut keep = true;
            let is_fill_bar = i == pos.entry_idx;
            if pos.is_buy {
                if !pos.tp1_hit {
                    if bar.low <= pos.active_sl {
                        if pos.be_early_moved {
                            sim.finalize(&pos, i, bar.ts_ms, pos.active_sl, "be_early", 0.0);
                        } else {
                            let exit_px = pos.sl - half_spread - slippage;
                            let loss_d = pos.entry_price - exit_px;
                            pos.max_adv = pos.max_adv.max(loss_d.max(0.0));
                            sim.finalize(&pos, i, bar.ts_ms, exit_px, "stop_loss", -(loss_d / pos.init_risk_dist));
                        }
                        keep = false;
                    } else {
                        pos.max_adv = pos.max_adv.max((pos.entry_price - bar.low).max(0.0));
                        if cfg.early_be_r > 0.0 && !pos.be_early_moved {
                            let trig = pos.entry_price + pos.init_risk_dist * cfg.early_be_r;
                            if (is_fill_bar && bar.close >= trig) || (!is_fill_bar && bar.high >= trig) {
                                pos.be_early_moved = true;
                                pos.active_sl = pos.entry_price;
                            }
                        }
                        if (is_fill_bar && bar.close >= pos.tp1) || (!is_fill_bar && bar.high >= pos.tp1) {
                            let tp1_ex = pos.tp1 - half_spread;
                            let tp1_r = (tp1_ex - pos.entry_price) / pos.init_risk_dist;
                            pos.tp1_hit = true;
                            pos.tp1_hit_idx = i as isize;
                            pos.tp1_locked_r = 0.5 * tp1_r;
                            pos.active_sl = pos.entry_price;
                            if (is_fill_bar && bar.close >= pos.tp2) || (!is_fill_bar && bar.high >= pos.tp2) {
                                let tp2_ex = pos.tp2 - half_spread;
                                let tp2_r = (tp2_ex - pos.entry_price) / pos.init_risk_dist;
                                pos.max_fav = pos.max_fav.max((tp2_ex - pos.entry_price).max(0.0));
                                sim.finalize(&pos, i, bar.ts_ms, tp2_ex, "tp2_hit", pos.tp1_locked_r + 0.5 * tp2_r);
                                keep = false;
                            } else {
                                pos.max_fav = pos.max_fav.max((bar.high - pos.entry_price).max(0.0));
                            }
                        } else {
                            pos.max_fav = pos.max_fav.max((bar.high - pos.entry_price).max(0.0));
                        }
                    }
                } else if (i as isize) > pos.tp1_hit_idx {
                    if bar.low <= pos.active_sl {
                        sim.finalize(&pos, i, bar.ts_ms, pos.active_sl, "be_after_tp1", pos.tp1_locked_r);
                        keep = false;
                    } else if bar.high >= pos.tp2 {
                        let tp2_ex = pos.tp2 - half_spread;
                        let tp2_r = (tp2_ex - pos.entry_price) / pos.init_risk_dist;
                        pos.max_fav = pos.max_fav.max((tp2_ex - pos.entry_price).max(0.0));
                        sim.finalize(&pos, i, bar.ts_ms, tp2_ex, "tp2_hit", pos.tp1_locked_r + 0.5 * tp2_r);
                        keep = false;
                    } else {
                        pos.max_adv = pos.max_adv.max((pos.entry_price - bar.low).max(0.0));
                        pos.max_fav = pos.max_fav.max((bar.high - pos.entry_price).max(0.0));
                    }
                }
            } else if !pos.tp1_hit {
                if bar.high >= pos.active_sl {
                    if pos.be_early_moved {
                        sim.finalize(&pos, i, bar.ts_ms, pos.active_sl, "be_early", 0.0);
                    } else {
                        let exit_px = pos.sl + half_spread + slippage;
                        let loss_d = exit_px - pos.entry_price;
                        pos.max_adv = pos.max_adv.max(loss_d.max(0.0));
                        sim.finalize(&pos, i, bar.ts_ms, exit_px, "stop_loss", -(loss_d / pos.init_risk_dist));
                    }
                    keep = false;
                } else {
                    pos.max_adv = pos.max_adv.max((bar.high - pos.entry_price).max(0.0));
                    if cfg.early_be_r > 0.0 && !pos.be_early_moved {
                        let trig = pos.entry_price - pos.init_risk_dist * cfg.early_be_r;
                        if (is_fill_bar && bar.close <= trig) || (!is_fill_bar && bar.low <= trig) {
                            pos.be_early_moved = true;
                            pos.active_sl = pos.entry_price;
                        }
                    }
                    if (is_fill_bar && bar.close <= pos.tp1) || (!is_fill_bar && bar.low <= pos.tp1) {
                        let tp1_ex = pos.tp1 + half_spread;
                        let tp1_r = (pos.entry_price - tp1_ex) / pos.init_risk_dist;
                        pos.tp1_hit = true;
                        pos.tp1_hit_idx = i as isize;
                        pos.tp1_locked_r = 0.5 * tp1_r;
                        pos.active_sl = pos.entry_price;
                        if (is_fill_bar && bar.close <= pos.tp2) || (!is_fill_bar && bar.low <= pos.tp2) {
                            let tp2_ex = pos.tp2 + half_spread;
                            let tp2_r = (pos.entry_price - tp2_ex) / pos.init_risk_dist;
                            pos.max_fav = pos.max_fav.max((pos.entry_price - tp2_ex).max(0.0));
                            sim.finalize(&pos, i, bar.ts_ms, tp2_ex, "tp2_hit", pos.tp1_locked_r + 0.5 * tp2_r);
                            keep = false;
                        } else {
                            pos.max_fav = pos.max_fav.max((pos.entry_price - bar.low).max(0.0));
                        }
                    } else {
                        pos.max_fav = pos.max_fav.max((pos.entry_price - bar.low).max(0.0));
                    }
                }
            } else if (i as isize) > pos.tp1_hit_idx {
                if bar.high >= pos.active_sl {
                    sim.finalize(&pos, i, bar.ts_ms, pos.active_sl, "be_after_tp1", pos.tp1_locked_r);
                    keep = false;
                } else if bar.low <= pos.tp2 {
                    let tp2_ex = pos.tp2 + half_spread;
                    let tp2_r = (pos.entry_price - tp2_ex) / pos.init_risk_dist;
                    pos.max_fav = pos.max_fav.max((pos.entry_price - tp2_ex).max(0.0));
                    sim.finalize(&pos, i, bar.ts_ms, tp2_ex, "tp2_hit", pos.tp1_locked_r + 0.5 * tp2_r);
                    keep = false;
                } else {
                    pos.max_adv = pos.max_adv.max((bar.high - pos.entry_price).max(0.0));
                    pos.max_fav = pos.max_fav.max((pos.entry_price - bar.low).max(0.0));
                }
            }
            if keep {
                active = Some(pos);
            }
        }

        if cfg.max_trades > 0 && sim.trades.len() >= cfg.max_trades {
            break;
        }

        if active.is_none() && pending.is_none() {
            while htf_ptr < htf_bars.len() && htf_bars[htf_ptr].ts_ms + cfg.htf_tf_ms <= bar.ts_ms {
                htf_ptr += 1;
            }
            let htf_slice = if htf_ptr > 0 {
                &htf_bars[htf_ptr.saturating_sub(60)..htf_ptr]
            } else {
                &[]
            };
            let win_start = i.saturating_sub(150);
            let sig = evaluate_rolling_bar(&ltf_bars[win_start..=i], htf_slice, sim.cur_balance, cfg, news_blocked_ms);

            match sig.grade {
                'A' => grade_a += 1,
                'B' => {
                    grade_b += 1;
                    skipped += 1;
                }
                _ => {
                    grade_c += 1;
                    skipped += 1;
                }
            }

            if sig.executable {
                exec_grade_a += 1;
                if cfg.exec_model == ExecModel::Confirmation {
                    let nom = sig.entry_price;
                    let entry_px = if sig.stance_buy { nom + half_spread } else { nom - half_spread };
                    let rd = (nom - sig.stop_loss).abs().max(1e-5);
                    filled_cnt += 1;
                    active = Some(ActivePos {
                        id: sim.trades.len() + 1,
                        setup: sig.setup,
                        is_buy: sig.stance_buy,
                        entry_idx: i,
                        entry_ts: bar.ts_ms,
                        entry_price: entry_px,
                        sl: sig.stop_loss,
                        active_sl: sig.stop_loss,
                        tp1: sig.take_profit1,
                        tp2: sig.take_profit2,
                        planned_rr: sig.rr_ratio,
                        lot_size: sig.lot_size,
                        risk_usd: sig.risk_usd,
                        max_adv: 0.0,
                        max_fav: 0.0,
                        init_risk_dist: rd,
                        tp1_hit: false,
                        tp1_hit_idx: -1,
                        tp1_locked_r: 0.0,
                        be_early_moved: false,
                    });
                } else {
                    pending_cnt += 1;
                    pending = Some(PendingOrder {
                        limit_price: sig.entry_price,
                        sl: sig.stop_loss,
                        tp1: sig.take_profit1,
                        tp2: sig.take_profit2,
                        planned_rr: sig.rr_ratio,
                        lot_size: sig.lot_size,
                        risk_usd: sig.risk_usd,
                        setup: sig.setup,
                        is_buy: sig.stance_buy,
                        created_idx: i,
                    });
                }
            }
        }
    }

    if let (Some(pos), Some(last_b)) = (active, ltf_bars.last()) {
        let exit_px = if pos.is_buy { last_b.close - half_spread } else { last_b.close + half_spread };
        let raw_r = if pos.is_buy {
            (exit_px - pos.entry_price) / pos.init_risk_dist
        } else {
            (pos.entry_price - exit_px) / pos.init_risk_dist
        };
        let pnl_r = if pos.tp1_hit { pos.tp1_locked_r + 0.5 * raw_r } else { raw_r };
        sim.finalize(&pos, ltf_bars.len() - 1, last_b.ts_ms, exit_px, "end_of_data", pnl_r);
    }

    let trades = sim.trades;
    let total_trades = trades.len();
    let win_list: Vec<&PaBacktestTradeOut> = trades.iter().filter(|t| t.pnl_r > 0.0).collect();
    let loss_list: Vec<&PaBacktestTradeOut> = trades.iter().filter(|t| t.pnl_r < 0.0).collect();
    let win_trades = win_list.len();
    let loss_trades = loss_list.len();
    let win_rate = if total_trades > 0 { round_dec((win_trades as f64 / total_trades as f64) * 100.0, 2) } else { 0.0 };
    let loss_rate = if total_trades > 0 { round_dec((loss_trades as f64 / total_trades as f64) * 100.0, 2) } else { 0.0 };
    let avg_win_r = if win_list.is_empty() { 0.0 } else { round_dec(win_list.iter().map(|t| t.pnl_r).sum::<f64>() / win_list.len() as f64, 2) };
    let avg_loss_r = if loss_list.is_empty() { 0.0 } else { round_dec(loss_list.iter().map(|t| t.pnl_r.abs()).sum::<f64>() / loss_list.len() as f64, 2) };

    let total_pnl_usd = round_dec(sim.cur_balance - cfg.initial_balance, 2);
    let raw_total_r: f64 = trades.iter().map(|t| t.pnl_r).sum();
    let total_pnl_r = round_dec(raw_total_r, 2);
    let expectancy_r = if total_trades > 0 { round_dec(raw_total_r / total_trades as f64, 2) } else { 0.0 };
    let gross_profit: f64 = trades.iter().filter(|t| t.pnl_usd > 0.0).map(|t| t.pnl_usd).sum();
    let gross_loss: f64 = trades.iter().filter(|t| t.pnl_usd < 0.0).map(|t| t.pnl_usd).sum::<f64>().abs();
    let profit_factor = if gross_loss > 0.0 {
        round_dec(gross_profit / gross_loss, 2)
    } else if gross_profit > 0.0 {
        999.0
    } else {
        0.0
    };
    let return_pct = round_dec((total_pnl_usd / cfg.initial_balance) * 100.0, 2);
    let avg_mae_points = if total_trades > 0 { round_dec(trades.iter().map(|t| t.mae_points).sum::<f64>() / total_trades as f64, 4) } else { 0.0 };
    let avg_mfe_points = if total_trades > 0 { round_dec(trades.iter().map(|t| t.mfe_points).sum::<f64>() / total_trades as f64, 4) } else { 0.0 };
    let avg_stop_distance = if total_trades > 0 { round_dec(trades.iter().map(|t| t.initial_risk_dist).sum::<f64>() / total_trades as f64, 4) } else { 0.0 };
    let avg_tp1_distance = if total_trades > 0 { round_dec(trades.iter().map(|t| (t.take_profit1 - t.entry_price).abs()).sum::<f64>() / total_trades as f64, 4) } else { 0.0 };
    let avg_bars_held = if total_trades > 0 {
        (trades.iter().map(|t| t.bars_held as f64).sum::<f64>() / total_trades as f64).round() as i64
    } else {
        0
    };

    let mut by_setup: HashMap<&'static str, Vec<&PaBacktestTradeOut>> = HashMap::new();
    for t in &trades {
        by_setup.entry(t.setup).or_default().push(t);
    }
    let setups = [
        PaSetupType::SmcASequence,
        PaSetupType::LiquiditySweepReversal,
        PaSetupType::TrendPullback,
        PaSetupType::FalseBreakout,
        PaSetupType::BreakoutRetest,
        PaSetupType::RangeFade,
    ];
    let setup_breakdown = setups
        .iter()
        .map(|s| {
            let name = s.as_str();
            let st = by_setup.get(name).map(|v| v.as_slice()).unwrap_or(&[]);
            let cnt = st.len();
            let wins = st.iter().filter(|t| t.pnl_r > 0.0).count();
            let losses = st.iter().filter(|t| t.pnl_r < 0.0).count();
            let raw_r: f64 = st.iter().map(|t| t.pnl_r).sum();
            let gp: f64 = st.iter().filter(|t| t.pnl_usd > 0.0).map(|t| t.pnl_usd).sum();
            let gl: f64 = st.iter().filter(|t| t.pnl_usd < 0.0).map(|t| t.pnl_usd).sum::<f64>().abs();
            PaSetupStatOut {
                setup: name,
                trades_count: cnt,
                win_count: wins,
                loss_count: losses,
                win_rate: if cnt > 0 { round_dec((wins as f64 / cnt as f64) * 100.0, 2) } else { 0.0 },
                total_pnl_r: round_dec(raw_r, 2),
                total_pnl_usd: round_dec(st.iter().map(|t| t.pnl_usd).sum(), 2),
                expectancy_r: if cnt > 0 { round_dec(raw_r / cnt as f64, 2) } else { 0.0 },
                profit_factor: if gl > 0.0 { round_dec(gp / gl, 2) } else if gp > 0.0 { 999.0 } else { 0.0 },
                avg_hold_bars: if cnt > 0 { (st.iter().map(|t| t.bars_held as f64).sum::<f64>() / cnt as f64).round() as i64 } else { 0 },
                avg_mae_r: if cnt > 0 { round_dec(st.iter().map(|t| t.mae_r).sum::<f64>() / cnt as f64, 2) } else { 0.0 },
                avg_mfe_r: if cnt > 0 { round_dec(st.iter().map(|t| t.mfe_r).sum::<f64>() / cnt as f64, 2) } else { 0.0 },
            }
        })
        .collect();

    let tp2_hit_count = trades.iter().filter(|t| t.exit_reason == "tp2_hit" || t.exit_reason == "take_profit").count();
    let be_hit_count = trades.iter().filter(|t| t.exit_reason == "be_after_tp1" || t.exit_reason == "be_early").count();
    let sl_hit_count = trades.iter().filter(|t| t.exit_reason == "stop_loss").count();
    let end_of_data_count = trades.iter().filter(|t| t.exit_reason == "end_of_data").count();
    let tp1_reached_count = trades.iter().filter(|t| t.tp1_hit).count();
    let fill_denom = filled_cnt + invalidated_cnt + expired_cnt;

    PaBacktestResultOut {
        total_candles: ltf_bars.len(),
        initial_balance: cfg.initial_balance,
        final_balance: round_dec(sim.cur_balance, 2),
        total_pnl_usd,
        total_pnl_r,
        return_pct,
        total_trades,
        win_trades,
        loss_trades,
        win_rate,
        loss_rate,
        avg_win_r,
        avg_loss_r,
        expectancy_r,
        profit_factor,
        max_drawdown_pct: round_dec(sim.max_dd_pct, 2),
        max_drawdown_usd: round_dec(sim.max_dd_usd, 2),
        avg_mae_points,
        avg_mfe_points,
        avg_stop_distance,
        avg_tp1_distance,
        avg_bars_held,
        grade_distribution: PaGradeDistOut {
            grade_a,
            grade_b,
            grade_c,
            skipped_trades: skipped,
        },
        executable_grade_a_count: exec_grade_a,
        end_of_data_count,
        setup_breakdown,
        equity_curve: sim.equity_curve,
        trades,
        pending_orders_count: pending_cnt,
        filled_orders_count: filled_cnt,
        invalidated_orders_count: invalidated_cnt,
        chased_orders_count: chased_cnt,
        expired_orders_count: expired_cnt,
        tp1_reached_count,
        tp2_hit_count,
        be_hit_count,
        sl_hit_count,
        tp1_hit_rate_pct: if total_trades > 0 { round_dec((tp1_reached_count as f64 / total_trades as f64) * 100.0, 1) } else { 0.0 },
        tp2_hit_rate_pct: if total_trades > 0 { round_dec((tp2_hit_count as f64 / total_trades as f64) * 100.0, 1) } else { 0.0 },
        be_hit_rate_pct: if total_trades > 0 { round_dec((be_hit_count as f64 / total_trades as f64) * 100.0, 1) } else { 0.0 },
        sl_hit_rate_pct: if total_trades > 0 { round_dec((sl_hit_count as f64 / total_trades as f64) * 100.0, 1) } else { 0.0 },
        fill_rate_pct: if fill_denom > 0 { round_dec((filled_cnt as f64 / fill_denom as f64) * 100.0, 1) } else { 0.0 },
    }
}
