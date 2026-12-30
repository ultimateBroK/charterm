use super::indicators::{round_dec, PaSummary};
use super::types::{
    BarCandidatesEval, CandidateSetup, CloseThird, Direction, PaBacktestConfig,
    PaCandidateSignalOut, StructureBias, ZoneFreshness, MIN_EXECUTABLE_SCORE, MIN_REWARD_RISK,
};

#[inline]
pub(super) fn compute_adaptive_levels(
    direction: Direction,
    entry: f64,
    structural_sl: f64,
    atr: f64,
    pip_size: f64,
    decimals: u32,
) -> (f64, f64, f64) {
    let safe_atr = if atr.is_finite() && atr > 0.0 { atr } else { 5.0 * pip_size };
    let raw_dist = match direction {
        Direction::Buy => entry - structural_sl,
        Direction::Sell => structural_sl - entry,
    };
    let min_sl = (safe_atr * 1.8).max(4.0 * pip_size);
    let max_sl = (safe_atr * 3.0).max(min_sl);
    let sl_dist = if raw_dist.is_finite() && raw_dist > 0.0 {
        raw_dist.max(min_sl).min(max_sl)
    } else {
        (safe_atr * 2.0).max(5.0 * pip_size)
    };
    let tp1_dist = sl_dist * 2.0;
    let tp2_dist = sl_dist * 3.0;
    match direction {
        Direction::Buy => (
            round_dec(entry - sl_dist, decimals),
            round_dec(entry + tp1_dist, decimals),
            round_dec(entry + tp2_dist, decimals),
        ),
        Direction::Sell => (
            round_dec(entry + sl_dist, decimals),
            round_dec(entry - tp1_dist, decimals),
            round_dec(entry - tp2_dist, decimals),
        ),
    }
}

#[inline]
pub(super) fn score_setup(
    direction: Direction,
    htf_bias: StructureBias,
    freshness: ZoneFreshness,
    pa: &PaSummary,
    has_liq_or_dol: bool,
    in_kz: bool,
    has_news: bool,
    rr: f64,
) -> (i32, i32) {
    let htf_score = match (direction, htf_bias) {
        (Direction::Buy, StructureBias::Bullish) | (Direction::Sell, StructureBias::Bearish) => 2,
        (_, StructureBias::Neutral) => 1,
        _ => 0,
    };
    let zone_score = match freshness {
        ZoneFreshness::Untested => 2,
        ZoneFreshness::TestedOnce => 1,
        ZoneFreshness::TestedMultiple => 0,
    };
    let close_aligned = match direction {
        Direction::Buy => pa.close_third == CloseThird::TopThird || pa.is_displacement,
        Direction::Sell => pa.close_third == CloseThird::BottomThird || pa.is_displacement,
    };
    let candle_score = if pa.relative_atr >= 0.8 && close_aligned { 1 } else { 0 };
    let liq_score = if has_liq_or_dol { 1 } else { 0 };
    let kz_score = if in_kz { 1 } else { 0 };
    let news_score = if has_news { 0 } else { 1 };
    let rr_score = if rr >= MIN_REWARD_RISK { 1 } else { 0 };

    let total = htf_score + zone_score + candle_score + liq_score + kz_score + news_score + rr_score;
    (total, htf_score)
}

#[inline]
pub(super) fn compute_lot_size(symbol_class: u32, entry: f64, sl: f64, risk_usd: f64) -> f64 {
    if !entry.is_finite() || !sl.is_finite() || !risk_usd.is_finite() || entry <= 0.0 || sl <= 0.0 || risk_usd <= 0.0 || entry == sl {
        return 0.0;
    }
    let diff = (entry - sl).abs();
    let raw_loss = match symbol_class {
        1 => diff * 100.0,
        2 => (diff / entry.max(0.001)) * 100_000.0,
        3 => diff,
        _ => diff * 100_000.0,
    };
    let loss_per_lot = round_dec(raw_loss, 2);
    if !loss_per_lot.is_finite() || loss_per_lot <= 0.0 {
        return 0.0;
    }
    let raw_lot = risk_usd / loss_per_lot;
    let floored = ((raw_lot + 1e-9) * 100.0).floor() / 100.0;
    if floored >= 0.01 { round_dec(floored, 2) } else { 0.0 }
}

pub(super) fn qualifies_for_execution(grade: char, score: i32, htf: i32, rr: f64) -> bool {
    grade == 'A' && score >= MIN_EXECUTABLE_SCORE && htf >= 1 && rr >= MIN_REWARD_RISK
}

pub(super) fn score_and_pick_best<'a>(
    cands: impl Iterator<Item = &'a CandidateSetup>,
    eval: &BarCandidatesEval,
    account_balance: f64,
    cfg: &PaBacktestConfig,
) -> Option<(CandidateSetup, i32, char, i32, f64, (f64, f64, f64))> {
    let mut best: Option<(CandidateSetup, i32, char, i32, f64, (f64, f64, f64))> = None;
    for &c in cands {
        let levels = compute_adaptive_levels(
            c.direction,
            c.entry_price,
            c.structural_sl,
            eval.atr,
            cfg.pip_size,
            cfg.decimals,
        );
        let sl_dist = (c.entry_price - levels.0).abs();
        let tp_dist = (levels.1 - c.entry_price).abs();
        let rr = if sl_dist > 0.0 { round_dec(tp_dist / sl_dist, 2) } else { 0.0 };
        let (total_score, htf_score) = score_setup(
            c.direction,
            eval.htf_bias,
            c.zone_freshness,
            &eval.ltf_pa,
            c.has_liq_or_dol,
            eval.in_kz,
            eval.has_news,
            rr,
        );
        let grade = if total_score >= 7 { 'A' } else if total_score >= 5 { 'B' } else { 'C' };

        let replace = match best {
            None => true,
            Some((bc, bscore, _bgrade, bhtf, brr, _)) => {
                let cur_a = qualifies_for_execution(grade, total_score, htf_score, rr);
                let best_a = qualifies_for_execution(_bgrade, bscore, bhtf, brr);
                if cur_a != best_a {
                    cur_a
                } else if total_score != bscore {
                    total_score > bscore
                } else if htf_score != bhtf {
                    htf_score > bhtf
                } else if rr != brr {
                    rr > brr
                } else {
                    c.setup.priority() > bc.setup.priority()
                }
            }
        };
        if replace {
            best = Some((c, total_score, grade, htf_score, rr, levels));
        }
    }
    let _ = account_balance;
    best
}

pub(super) fn to_candidate_out(
    bc: CandidateSetup,
    total_score: i32,
    grade: char,
    htf_score: i32,
    levels: (f64, f64, f64),
    account_balance: f64,
    cfg: &PaBacktestConfig,
) -> PaCandidateSignalOut {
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
    PaCandidateSignalOut {
        setup: bc.setup.as_str(),
        direction: if bc.direction == Direction::Buy { "buy" } else { "sell" },
        entry_price: entry,
        entry_min,
        entry_max,
        stop_loss: sl,
        take_profit1: tp1,
        take_profit2: tp2,
        structural_sl: bc.structural_sl,
        rr_ratio: actual_rr,
        lot_size,
        risk_usd,
        zone_freshness: match bc.zone_freshness {
            ZoneFreshness::Untested => "untested",
            ZoneFreshness::TestedOnce => "tested_once",
            ZoneFreshness::TestedMultiple => "tested_multiple",
        },
        has_liq_or_dol: bc.has_liq_or_dol,
        total_score,
        htf_score,
        grade: match grade {
            'A' => "A",
            'B' => "B",
            _ => "C",
        },
        ref_a: bc.ref_a,
        ref_b: bc.ref_b,
    }
}
