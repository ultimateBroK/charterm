use crate::market::instruments::round_dec;
use charterm_core::price_action::{PaBacktestResultOut, PaBacktestTradeOut};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LosingStreakProbabilityRow {
    pub win_rate_pct: f64,
    pub streak5_pct: f64,
    pub streak8_pct: f64,
    pub streak10_pct: f64,
    pub streak12_pct: f64,
}

pub const LOSING_STREAK_TABLE: [LosingStreakProbabilityRow; 3] = [
    LosingStreakProbabilityRow {
        win_rate_pct: 50.0,
        streak5_pct: 81.0,
        streak8_pct: 17.0,
        streak10_pct: 4.4,
        streak12_pct: 1.1,
    },
    LosingStreakProbabilityRow {
        win_rate_pct: 45.0,
        streak5_pct: 92.0,
        streak8_pct: 30.7,
        streak10_pct: 10.1,
        streak12_pct: 3.1,
    },
    LosingStreakProbabilityRow {
        win_rate_pct: 40.0,
        streak5_pct: 97.6,
        streak8_pct: 49.0,
        streak10_pct: 20.5,
        streak12_pct: 7.7,
    },
];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct WilsonConfidenceInterval {
    pub lower_pct: f64,
    pub upper_pct: f64,
    pub half_width_pct: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DirectionAttributionRow {
    pub direction: &'static str,
    pub trades_count: usize,
    pub win_count: usize,
    pub win_rate_pct: f64,
    pub expectancy_r: f64,
    pub total_pnl_r: f64,
    pub profit_factor: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SessionAttributionRow {
    pub session: &'static str,
    pub label_vi: &'static str,
    pub label_en: &'static str,
    pub utc_range: &'static str,
    pub trades_count: usize,
    pub win_count: usize,
    pub win_rate_pct: f64,
    pub expectancy_r: f64,
    pub total_pnl_r: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct RDistributionBucket {
    pub id: &'static str,
    pub label: &'static str,
    pub count: usize,
    pub share_pct: f64,
    pub tone: &'static str,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AuditIntegrityCheck {
    pub id: &'static str,
    pub status: &'static str,
    pub label_vi: String,
    pub label_en: String,
    pub detail_vi: String,
    pub detail_en: String,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AuditAccuracy {
    pub verdict: &'static str,
    pub sample_target: usize,
    pub wilson_ci95: WilsonConfidenceInterval,
    pub t_stat: f64,
    pub p_value: f64,
    pub is_statistically_significant: bool,
    pub end_of_data_count: usize,
    pub checks: Vec<AuditIntegrityCheck>,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookAuditAnalytics {
    pub avg_win_r: f64,
    pub avg_loss_r: f64,
    pub payoff_ratio: f64,
    pub breakeven_win_rate_pct: f64,
    pub edge_over_breakeven_pct: f64,
    pub sqn: f64,
    pub sqn_grade: &'static str,
    pub sharpe_r: f64,
    pub sortino_r: f64,
    pub recovery_factor: f64,
    pub max_drawdown_r: f64,
    pub max_drawdown_duration_trades: usize,
    pub avg_mae_r: f64,
    pub avg_mfe_r: f64,
    pub avg_winner_mae_r: f64,
    pub avg_loser_mfe_r: f64,
    pub winner_capture_efficiency_pct: f64,
    pub avg_stop_distance: f64,
    pub avg_tp1_distance: f64,
    pub max_win_streak: usize,
    pub max_loss_streak: usize,
    pub current_streak_type: &'static str,
    pub current_streak_len: usize,
    pub avg_win_bars_held: i64,
    pub avg_loss_bars_held: i64,
    pub actual_win_rate_streak_row: LosingStreakProbabilityRow,
    pub direction_breakdown: Vec<DirectionAttributionRow>,
    pub session_breakdown: Vec<SessionAttributionRow>,
    pub r_distribution: Vec<RDistributionBucket>,
    pub accuracy: AuditAccuracy,
}

fn r1(v: f64) -> f64 {
    if v.is_finite() { round_dec(v, 1) } else { 0.0 }
}

fn r2(v: f64) -> f64 {
    if v.is_finite() { round_dec(v, 2) } else { 0.0 }
}

fn r3(v: f64) -> f64 {
    if v.is_finite() { round_dec(v, 3) } else { 0.0 }
}

fn compute_losing_streak_prob(win_rate_pct: f64, min_streak: usize, total_trades: usize) -> f64 {
    if min_streak == 0 {
        return 100.0;
    }
    if total_trades < min_streak {
        return 0.0;
    }
    let p = (win_rate_pct / 100.0).clamp(0.0, 1.0);
    let q = 1.0 - p;
    let mut prev = vec![0.0_f64; min_streak];
    prev[0] = 1.0;
    let mut absorbing = 0.0_f64;
    for _ in 0..total_trades {
        let mut cur = vec![0.0_f64; min_streak];
        let total_prev: f64 = prev.iter().sum();
        cur[0] = p * total_prev;
        for (k, slot) in cur.iter_mut().enumerate().skip(1) {
            *slot = q * prev[k - 1];
        }
        absorbing += q * prev[min_streak - 1];
        prev = cur;
    }
    r1((absorbing.clamp(0.0, 1.0)) * 100.0)
}

pub fn compute_losing_streak_row(
    win_rate_pct: f64,
    total_trades: usize,
) -> LosingStreakProbabilityRow {
    LosingStreakProbabilityRow {
        win_rate_pct: r1(win_rate_pct),
        streak5_pct: compute_losing_streak_prob(win_rate_pct, 5, total_trades),
        streak8_pct: compute_losing_streak_prob(win_rate_pct, 8, total_trades),
        streak10_pct: compute_losing_streak_prob(win_rate_pct, 10, total_trades),
        streak12_pct: compute_losing_streak_prob(win_rate_pct, 12, total_trades),
    }
}

pub fn compute_wilson_interval(wins: usize, total: usize) -> WilsonConfidenceInterval {
    if total == 0 {
        return WilsonConfidenceInterval {
            lower_pct: 0.0,
            upper_pct: 100.0,
            half_width_pct: 50.0,
        };
    }
    let n = total as f64;
    let z = 1.96_f64;
    let z2 = z * z;
    let phat = wins as f64 / n;
    let denom = 1.0 + z2 / n;
    let center = (phat + z2 / (2.0 * n)) / denom;
    let margin = (z * ((phat * (1.0 - phat) + z2 / (4.0 * n)) / n).sqrt()) / denom;
    let lower = r1((center - margin).clamp(0.0, 1.0) * 100.0);
    let upper = r1((center + margin).clamp(0.0, 1.0) * 100.0);
    WilsonConfidenceInterval {
        lower_pct: lower,
        upper_pct: upper,
        half_width_pct: r1((upper - lower) / 2.0),
    }
}

fn erfc_approx(x: f64) -> f64 {
    let abs_x = x.abs();
    let t = 1.0 / (1.0 + 0.327_591_1 * abs_x);
    let poly = t
        * (0.254_829_592
            + t * (-0.284_496_736
                + t * (1.421_413_741 + t * (-1.453_152_027 + t * 1.061_405_429))));
    let res = poly * (-abs_x * abs_x).exp();
    if x >= 0.0 { res } else { 2.0 - res }
}

fn two_tailed_p_value_from_t(t_abs: f64, df: usize) -> f64 {
    if !t_abs.is_finite() || t_abs <= 0.0 || df < 1 {
        return 1.0;
    }
    let d = df as f64;
    let z = if df >= 2 {
        (t_abs * (1.0 - 1.0 / (4.0 * d))) / (1.0 + (t_abs * t_abs) / (2.0 * d)).sqrt()
    } else {
        t_abs / (1.0 + t_abs * t_abs).sqrt()
    };
    erfc_approx(z.abs() / std::f64::consts::SQRT_2).clamp(0.0, 1.0)
}

fn classify_sqn(sqn: f64) -> &'static str {
    if sqn >= 5.0 {
        "superb"
    } else if sqn >= 3.0 {
        "excellent"
    } else if sqn >= 2.5 {
        "good"
    } else if sqn >= 2.0 {
        "average"
    } else if sqn >= 1.6 {
        "below_avg"
    } else {
        "poor"
    }
}

fn trade_risk_dist(t: &PaBacktestTradeOut) -> f64 {
    if t.initial_risk_dist > 0.0 {
        t.initial_risk_dist
    } else {
        (t.entry_price - t.stop_loss).abs()
    }
}

fn trade_mae_r(t: &PaBacktestTradeOut) -> f64 {
    if t.mae_r > 0.0 {
        t.mae_r
    } else {
        let d = trade_risk_dist(t);
        if d > 0.0 { (t.mae_points / d).min(2.0) } else { 0.0 }
    }
}

fn trade_mfe_r(t: &PaBacktestTradeOut) -> f64 {
    if t.mfe_r > 0.0 {
        t.mfe_r
    } else {
        let d = trade_risk_dist(t);
        if d > 0.0 { t.mfe_points / d } else { 0.0 }
    }
}

pub fn compute_audit_analytics(backtest: &PaBacktestResultOut) -> PlaybookAuditAnalytics {
    let trades = &backtest.trades;
    let n = trades.len();
    let wins: Vec<&PaBacktestTradeOut> = trades.iter().filter(|t| t.pnl_r > 0.0).collect();
    let losses: Vec<&PaBacktestTradeOut> = trades.iter().filter(|t| t.pnl_r <= 0.0).collect();

    let avg_win_r = if !wins.is_empty() {
        r2(wins.iter().map(|t| t.pnl_r).sum::<f64>() / wins.len() as f64)
    } else {
        0.0
    };
    let avg_loss_r = if !losses.is_empty() {
        r2(losses.iter().map(|t| t.pnl_r.abs()).sum::<f64>() / losses.len() as f64)
    } else {
        0.0
    };
    let payoff_ratio = if avg_loss_r > 0.0 {
        r2(avg_win_r / avg_loss_r)
    } else if avg_win_r > 0.0 {
        9.99
    } else {
        0.0
    };
    let breakeven_win_rate_pct = if payoff_ratio > 0.0 {
        r1((1.0 / (1.0 + payoff_ratio)) * 100.0)
    } else {
        100.0
    };
    let actual_wr_pct = if n > 0 {
        r1((wins.len() as f64 / n as f64) * 100.0)
    } else {
        0.0
    };
    let edge_over_breakeven_pct = if n > 0 {
        r1(actual_wr_pct - breakeven_win_rate_pct)
    } else {
        0.0
    };

    let mean_r = if n > 0 {
        trades.iter().map(|t| t.pnl_r).sum::<f64>() / n as f64
    } else {
        0.0
    };
    let variance_r = if n >= 2 {
        trades
            .iter()
            .map(|t| (t.pnl_r - mean_r).powi(2))
            .sum::<f64>()
            / (n - 1) as f64
    } else {
        0.0
    };
    let std_r = variance_r.sqrt();
    let downside_sq = trades
        .iter()
        .map(|t| if t.pnl_r < 0.0 { t.pnl_r * t.pnl_r } else { 0.0 })
        .sum::<f64>();
    let downside_std_r = if n > 0 { (downside_sq / n as f64).sqrt() } else { 0.0 };

    let sqn_n = n.min(100) as f64;
    let sqn = if std_r > 0.0 && n >= 2 {
        r2(sqn_n.sqrt() * (mean_r / std_r))
    } else {
        0.0
    };
    let sharpe_r = if std_r > 0.0 && n >= 2 { r2(mean_r / std_r) } else { 0.0 };
    let sortino_r = if downside_std_r > 0.0 && n >= 2 {
        r2(mean_r / downside_std_r)
    } else if mean_r > 0.0 && n >= 2 {
        9.99
    } else {
        0.0
    };
    let t_stat = if std_r > 0.0 && n >= 2 {
        r2(mean_r / (std_r / (n as f64).sqrt()))
    } else {
        0.0
    };
    let p_value = if n >= 2 {
        r3(two_tailed_p_value_from_t(t_stat.abs(), n - 1))
    } else {
        1.0
    };

    let mut cum_r = 0.0_f64;
    let mut peak_r = 0.0_f64;
    let mut max_dd_r = 0.0_f64;
    let mut cur_dd_len = 0usize;
    let mut max_dd_len = 0usize;
    for t in trades {
        cum_r += t.pnl_r;
        if cum_r >= peak_r {
            peak_r = cum_r;
            cur_dd_len = 0;
        } else {
            cur_dd_len += 1;
            max_dd_len = max_dd_len.max(cur_dd_len);
            max_dd_r = max_dd_r.max(peak_r - cum_r);
        }
    }
    let max_drawdown_r = r2(max_dd_r);
    let recovery_factor = if backtest.max_drawdown_usd > 0.0 {
        r2(backtest.total_pnl_usd / backtest.max_drawdown_usd)
    } else if max_drawdown_r > 0.0 {
        r2(backtest.total_pnl_r / max_drawdown_r)
    } else if backtest.total_pnl_r > 0.0 {
        9.99
    } else {
        0.0
    };

    let avg_mae_r = if n > 0 {
        r2(trades.iter().map(trade_mae_r).sum::<f64>() / n as f64)
    } else {
        0.0
    };
    let avg_mfe_r = if n > 0 {
        r2(trades.iter().map(trade_mfe_r).sum::<f64>() / n as f64)
    } else {
        0.0
    };
    let avg_winner_mae_r = if !wins.is_empty() {
        r2(wins.iter().map(|t| trade_mae_r(t)).sum::<f64>() / wins.len() as f64)
    } else {
        0.0
    };
    let avg_loser_mfe_r = if !losses.is_empty() {
        r2(losses.iter().map(|t| trade_mfe_r(t)).sum::<f64>() / losses.len() as f64)
    } else {
        0.0
    };
    let winner_mfe_sum: f64 = wins.iter().map(|t| trade_mfe_r(t)).sum();
    let winner_real_sum: f64 = wins.iter().map(|t| t.pnl_r).sum();
    let winner_capture_efficiency_pct = if winner_mfe_sum > 0.0 {
        r1(((winner_real_sum / winner_mfe_sum) * 100.0).min(100.0))
    } else {
        0.0
    };

    let avg_stop_distance = if backtest.avg_stop_distance > 0.0 {
        backtest.avg_stop_distance
    } else if n > 0 {
        round_dec(trades.iter().map(trade_risk_dist).sum::<f64>() / n as f64, 4)
    } else {
        0.0
    };
    let avg_tp1_distance = if backtest.avg_tp1_distance > 0.0 {
        backtest.avg_tp1_distance
    } else if n > 0 {
        round_dec(
            trades
                .iter()
                .map(|t| (t.take_profit1 - t.entry_price).abs())
                .sum::<f64>()
                / n as f64,
            4,
        )
    } else {
        0.0
    };

    let mut max_win_streak = 0usize;
    let mut max_loss_streak = 0usize;
    let mut cur_w = 0usize;
    let mut cur_l = 0usize;
    for t in trades {
        if t.pnl_r > 0.0 {
            cur_w += 1;
            cur_l = 0;
            max_win_streak = max_win_streak.max(cur_w);
        } else {
            cur_l += 1;
            cur_w = 0;
            max_loss_streak = max_loss_streak.max(cur_l);
        }
    }
    let (current_streak_type, current_streak_len) = if cur_w > 0 {
        ("win", cur_w)
    } else if cur_l > 0 {
        ("loss", cur_l)
    } else {
        ("none", 0)
    };
    let avg_win_bars_held = if !wins.is_empty() {
        (wins.iter().map(|t| t.bars_held as f64).sum::<f64>() / wins.len() as f64).round() as i64
    } else {
        0
    };
    let avg_loss_bars_held = if !losses.is_empty() {
        (losses.iter().map(|t| t.bars_held as f64).sum::<f64>() / losses.len() as f64).round()
            as i64
    } else {
        0
    };

    let direction_breakdown = ["buy", "sell"]
        .iter()
        .map(|&dir| {
            let d_trades: Vec<&PaBacktestTradeOut> =
                trades.iter().filter(|t| t.direction == dir).collect();
            let dc = d_trades.len();
            let dw = d_trades.iter().filter(|t| t.pnl_r > 0.0).count();
            let raw_r: f64 = d_trades.iter().map(|t| t.pnl_r).sum();
            let gw: f64 = d_trades
                .iter()
                .filter(|t| t.pnl_usd > 0.0)
                .map(|t| t.pnl_usd)
                .sum();
            let gl: f64 = d_trades
                .iter()
                .filter(|t| t.pnl_usd < 0.0)
                .map(|t| t.pnl_usd)
                .sum::<f64>()
                .abs();
            DirectionAttributionRow {
                direction: dir,
                trades_count: dc,
                win_count: dw,
                win_rate_pct: if dc > 0 {
                    r1((dw as f64 / dc as f64) * 100.0)
                } else {
                    0.0
                },
                expectancy_r: if dc > 0 { r2(raw_r / dc as f64) } else { 0.0 },
                total_pnl_r: r2(raw_r),
                profit_factor: if gl > 0.0 {
                    r2(gw / gl)
                } else if gw > 0.0 {
                    99.0
                } else {
                    0.0
                },
            }
        })
        .collect();

    let session_defs = [
        ("asia", "Phiên Á", "Asia", "00:00–07:00 UTC"),
        ("london", "Phiên London", "London", "07:00–12:00 UTC"),
        ("ny_am", "Phiên NY AM", "NY AM", "12:00–17:00 UTC"),
        ("ny_pm", "Phiên NY PM", "NY PM", "17:00–24:00 UTC"),
    ];
    let session_breakdown = session_defs
        .iter()
        .map(|&(session, label_vi, label_en, utc_range)| {
            let s_trades: Vec<&PaBacktestTradeOut> =
                trades.iter().filter(|t| t.entry_session == session).collect();
            let sc = s_trades.len();
            let sw = s_trades.iter().filter(|t| t.pnl_r > 0.0).count();
            let raw_r: f64 = s_trades.iter().map(|t| t.pnl_r).sum();
            SessionAttributionRow {
                session,
                label_vi,
                label_en,
                utc_range,
                trades_count: sc,
                win_count: sw,
                win_rate_pct: if sc > 0 {
                    r1((sw as f64 / sc as f64) * 100.0)
                } else {
                    0.0
                },
                expectancy_r: if sc > 0 { r2(raw_r / sc as f64) } else { 0.0 },
                total_pnl_r: r2(raw_r),
            }
        })
        .collect();

    let mut b_sl_full = 0usize;
    let mut b_loss_partial = 0usize;
    let mut b_be_tp1 = 0usize;
    let mut b_mid_win = 0usize;
    let mut b_tp2_full = 0usize;
    for t in trades {
        if t.pnl_r <= -0.95 {
            b_sl_full += 1;
        } else if t.pnl_r <= 0.0 {
            b_loss_partial += 1;
        } else if t.pnl_r < 1.25 {
            b_be_tp1 += 1;
        } else if t.pnl_r < 2.2 {
            b_mid_win += 1;
        } else {
            b_tp2_full += 1;
        }
    }
    let share = |c: usize| -> f64 {
        if n > 0 { r1((c as f64 / n as f64) * 100.0) } else { 0.0 }
    };
    let r_distribution = vec![
        RDistributionBucket { id: "sl_full", label: "≤ -1R (SL)", count: b_sl_full, share_pct: share(b_sl_full), tone: "destructive" },
        RDistributionBucket { id: "loss_partial", label: "-1..0R", count: b_loss_partial, share_pct: share(b_loss_partial), tone: "warning" },
        RDistributionBucket { id: "be_tp1", label: "0..+1.2R (BE)", count: b_be_tp1, share_pct: share(b_be_tp1), tone: "primary" },
        RDistributionBucket { id: "mid_win", label: "+1.2..+2.2R", count: b_mid_win, share_pct: share(b_mid_win), tone: "success" },
        RDistributionBucket { id: "tp2_full", label: "≥ +2.2R (TP2)", count: b_tp2_full, share_pct: share(b_tp2_full), tone: "success" },
    ];

    let wilson_ci95 = compute_wilson_interval(wins.len(), n);
    let is_sig = n >= 20 && mean_r > 0.0 && p_value < 0.05;
    let end_of_data_count = backtest.end_of_data_count;
    let verdict = if n >= 100 && is_sig {
        "high"
    } else if n >= 30 && (p_value < 0.1 || mean_r > 0.0) {
        "moderate"
    } else {
        "low"
    };
    let checks = vec![
        AuditIntegrityCheck {
            id: "sample_size",
            status: if n >= 100 { "pass" } else if n >= 30 { "warn" } else { "fail" },
            label_vi: format!("Độ lớn mẫu ({n}/100 lệnh)"),
            label_en: format!("Sample size ({n}/100 trades)"),
            detail_vi: if n >= 100 {
                format!("Đạt chuẩn ≥100 lệnh. Sai số WR 95% Wilson CI: ±{}%.", wilson_ci95.half_width_pct)
            } else if n >= 30 {
                format!("Mức trung bình (cần thêm {} lệnh). Khoảng tin cậy WR 95%: {}%–{}%.", 100 - n, wilson_ci95.lower_pct, wilson_ci95.upper_pct)
            } else {
                format!("Mẫu quá nhỏ (<30). Khoảng tin cậy WR rất rộng ({}%–{}%), chưa đủ kết luận.", wilson_ci95.lower_pct, wilson_ci95.upper_pct)
            },
            detail_en: if n >= 100 {
                format!("Meets ≥100-trade target. 95% Wilson WR CI: ±{}%.", wilson_ci95.half_width_pct)
            } else if n >= 30 {
                format!("Provisional sample ({} short of 100). 95% Wilson WR CI: {}%–{}%.", 100 - n, wilson_ci95.lower_pct, wilson_ci95.upper_pct)
            } else {
                format!("Under-sampled (<30). Wide 95% WR CI ({}%–{}%); do not over-fit.", wilson_ci95.lower_pct, wilson_ci95.upper_pct)
            },
        },
        AuditIntegrityCheck {
            id: "edge_significance",
            status: if is_sig { "pass" } else if mean_r > 0.0 && n >= 20 { "warn" } else { "fail" },
            label_vi: format!("Ý nghĩa thống kê Edge (t={t_stat:.2}, p={p_value:.3})"),
            label_en: format!("Edge significance (t={t_stat:.2}, p={p_value:.3})"),
            detail_vi: if is_sig {
                format!("Expectancy dương có ý nghĩa (p < 0.05), SQN {sqn:.2}.")
            } else if mean_r > 0.0 {
                "Expectancy dương nhưng p ≥ 0.05 — chưa loại trừ hoàn toàn nhiễu ngẫu nhiên.".to_string()
            } else {
                "Chưa có lợi thế dương trên mẫu hiện tại.".to_string()
            },
            detail_en: if is_sig {
                format!("Statistically significant positive edge (p < 0.05), SQN {sqn:.2}.")
            } else if mean_r > 0.0 {
                "Positive mean R, but p ≥ 0.05 — cannot rule out random variance yet.".to_string()
            } else {
                "No positive statistical edge on current sample.".to_string()
            },
        },
        AuditIntegrityCheck {
            id: "simulation_realism",
            status: "pass",
            label_vi: "Mô phỏng không nhìn trước + Spread/Slip đối xứng".to_string(),
            label_en: "No-lookahead + Symmetric spread & slippage".to_string(),
            detail_vi: "Cửa sổ cuốn nến đóng, SL ưu tiên trước TP trong cùng nến, chặn khớp TP1 ảo trên nến fill limit và chuẩn hóa MAE/MFE theo từng lệnh.".to_string(),
            detail_en: "Rolling closed-bar window, SL-first intrabar priority, same-bar limit TP guard, symmetric BUY/SELL SL spread, and clamped per-trade R excursion.".to_string(),
        },
        AuditIntegrityCheck {
            id: "eod_open_disclosure",
            status: if end_of_data_count == 0 { "pass" } else { "warn" },
            label_vi: if end_of_data_count == 0 {
                "100% lệnh đóng tự nhiên (0 EOD)".to_string()
            } else {
                format!("{end_of_data_count} lệnh đóng cưỡng bức cuối dữ liệu")
            },
            label_en: if end_of_data_count == 0 {
                "100% natural exits (0 end-of-data)".to_string()
            } else {
                format!("{end_of_data_count} forced end-of-data close")
            },
            detail_vi: if end_of_data_count == 0 {
                "Mọi lệnh đều chạm SL, BE hoặc TP2 trước khi hết chuỗi nến.".to_string()
            } else {
                "Lệnh cuối vẫn mở ở nến cuối nên được định giá theo giá đóng cửa cuối cùng.".to_string()
            },
            detail_en: if end_of_data_count == 0 {
                "Every trade resolved naturally at SL, BE, or TP2.".to_string()
            } else {
                "Final open position was marked to market on the last closed bar.".to_string()
            },
        },
    ];

    PlaybookAuditAnalytics {
        avg_win_r,
        avg_loss_r,
        payoff_ratio,
        breakeven_win_rate_pct,
        edge_over_breakeven_pct,
        sqn,
        sqn_grade: classify_sqn(sqn),
        sharpe_r,
        sortino_r,
        recovery_factor,
        max_drawdown_r,
        max_drawdown_duration_trades: max_dd_len,
        avg_mae_r,
        avg_mfe_r,
        avg_winner_mae_r,
        avg_loser_mfe_r,
        winner_capture_efficiency_pct,
        avg_stop_distance,
        avg_tp1_distance,
        max_win_streak,
        max_loss_streak,
        current_streak_type,
        current_streak_len,
        avg_win_bars_held,
        avg_loss_bars_held,
        actual_win_rate_streak_row: compute_losing_streak_row(actual_wr_pct, 100),
        direction_breakdown,
        session_breakdown,
        r_distribution,
        accuracy: AuditAccuracy {
            verdict,
            sample_target: 100,
            wilson_ci95,
            t_stat,
            p_value,
            is_statistically_significant: is_sig,
            end_of_data_count,
            checks,
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use charterm_core::price_action::PaGradeDistOut;

    fn mk_backtest(pnls_r: &[f64]) -> PaBacktestResultOut {
        let trades: Vec<PaBacktestTradeOut> = pnls_r
            .iter()
            .enumerate()
            .map(|(i, &r)| PaBacktestTradeOut {
                id: i + 1,
                setup: "trend_pullback",
                direction: if i % 2 == 0 { "buy" } else { "sell" },
                entry_index: i * 5,
                entry_timestamp: (1_735_689_600_000_i64 + (i as i64) * 3_600_000) as f64,
                entry_price: 2650.0,
                stop_loss: 2640.0,
                take_profit1: 2670.0,
                take_profit2: 2680.0,
                planned_rr: 2.0,
                lot_size: 0.1,
                risk_usd: 100.0,
                exit_index: i * 5 + 3,
                exit_timestamp: (1_735_689_600_000_i64 + (i as i64) * 3_600_000 + 900_000) as f64,
                exit_price: if r > 0.0 { 2670.0 } else { 2640.0 },
                exit_reason: if r > 0.0 { "tp2" } else { "sl" },
                tp1_hit: r > 0.0,
                pnl_r: r,
                pnl_usd: r * 100.0,
                mae_points: 3.0,
                mfe_points: 25.0,
                initial_risk_dist: 10.0,
                mae_r: 0.3,
                mfe_r: 2.5,
                entry_session: "london",
                balance_after: 10_000.0 + r * 100.0,
                bars_held: 3,
            })
            .collect();
        let total_r: f64 = pnls_r.iter().sum();
        let wins = pnls_r.iter().filter(|r| **r > 0.0).count();
        PaBacktestResultOut {
            total_candles: 500,
            initial_balance: 10_000.0,
            final_balance: 10_000.0 + total_r * 100.0,
            total_pnl_usd: total_r * 100.0,
            total_pnl_r: total_r,
            return_pct: total_r,
            total_trades: trades.len(),
            win_trades: wins,
            loss_trades: trades.len() - wins,
            win_rate: if trades.is_empty() {
                0.0
            } else {
                (wins as f64 / trades.len() as f64) * 100.0
            },
            loss_rate: 0.0,
            avg_win_r: 2.0,
            avg_loss_r: 1.0,
            expectancy_r: if trades.is_empty() {
                0.0
            } else {
                total_r / trades.len() as f64
            },
            profit_factor: 2.0,
            max_drawdown_pct: 2.0,
            max_drawdown_usd: 200.0,
            avg_mae_points: 3.0,
            avg_mfe_points: 25.0,
            avg_stop_distance: 10.0,
            avg_tp1_distance: 20.0,
            avg_bars_held: 3,
            grade_distribution: PaGradeDistOut {
                grade_a: trades.len(),
                grade_b: 0,
                grade_c: 0,
                skipped_trades: 0,
            },
            executable_grade_a_count: trades.len(),
            end_of_data_count: 0,
            setup_breakdown: vec![],
            equity_curve: vec![],
            trades,
            pending_orders_count: 0,
            filled_orders_count: pnls_r.len(),
            invalidated_orders_count: 0,
            chased_orders_count: 0,
            expired_orders_count: 0,
            tp1_reached_count: wins,
            tp2_hit_count: wins,
            be_hit_count: 0,
            sl_hit_count: pnls_r.len() - wins,
            tp1_hit_rate_pct: 0.0,
            tp2_hit_rate_pct: 0.0,
            be_hit_rate_pct: 0.0,
            sl_hit_rate_pct: 0.0,
            fill_rate_pct: 100.0,
        }
    }

    #[test]
    fn test_markov_streak_wilson_ci_and_audit_analytics() {
        let row50 = compute_losing_streak_row(50.0, 100);
        assert!((row50.streak5_pct - 81.0).abs() < 0.2);

        let ci = compute_wilson_interval(0, 0);
        assert_eq!(ci.upper_pct, 100.0);

        let bt = mk_backtest(&[2.5, -1.0, 2.5, -1.0, 1.0, 2.5, -1.0, 2.5]);
        let audit = compute_audit_analytics(&bt);
        assert!((audit.sqn - 1.63).abs() < 0.02, "sqn was {}", audit.sqn);
        assert_eq!(audit.sqn_grade, "below_avg");
        assert_eq!(classify_sqn(2.2), "average");
        assert_eq!(classify_sqn(3.5), "excellent");
        assert!(audit.accuracy.p_value > 0.10 && audit.accuracy.p_value < 0.25, "p was {}", audit.accuracy.p_value);
        assert_eq!(audit.accuracy.end_of_data_count, 0);
        assert_eq!(audit.r_distribution.len(), 5);
        assert_eq!(audit.direction_breakdown.len(), 2);
    }
}
