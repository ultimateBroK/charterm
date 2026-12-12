//! High-speed portfolio behavioral bias audit & trading overview analytics.

use serde::Serialize;
use std::ffi::CString;
use std::os::raw::c_char;

/// Packed `f64` lanes per trade for `charterm_bias_audit_binary`:
/// `[origIdx, ticket, openMs, closeMs, openOrCloseMs, volume, openPrice, closePrice, sl, tp, isBuy, netPnl, cfShadowPnl, cfVerdictCode, journalFlags]`
pub const BIAS_TRADE_STRIDE: usize = 15;

// `journalFlags` bitmask
const JFLAG_REVENGE: u32 = 1 << 0;
const JFLAG_FOMO: u32 = 1 << 1;
const JFLAG_EARLY_EXIT: u32 = 1 << 2;
const JFLAG_ANCHOR_NOTE: u32 = 1 << 3;

// `cfVerdictCode`
const CF_NONE: i32 = 0;
const CF_PROTECTIVE_EXIT: i32 = 1;
const CF_EARLY_EXIT: i32 = 2;
const CF_DISCIPLINED: i32 = 3;

#[derive(Clone, Copy)]
struct PackedBiasTrade {
    orig_idx: usize,
    ticket: i64,
    open_ms: f64,
    close_ms: f64,
    sort_ms: f64,
    volume: f64,
    open_price: f64,
    close_price: f64,
    sl: f64,
    tp: f64,
    is_buy: bool,
    net_pnl: f64,
    cf_shadow_pnl: f64,
    cf_verdict: i32,
    journal_flags: u32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BiasComparisonRaw {
    pub orig_idx: usize,
    pub actual_pnl: f64,
    pub shadow_pnl: f64,
    pub delta_pnl: f64,
    pub actual_duration_min: i64,
    pub shadow_duration_min: i64,
    pub rule_code: i32, // 0=none, 1=Revenge, 2=FOMO, 3=ProtectiveExit, 4=EarlyExit, 5=Anchoring, 6=Disposition
    pub msg_kind: i32,  // Maps exact localized string variant in TS wrapper
    pub is_hypothetical: bool,
    pub is_replay_verified: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cooldown_minutes: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub trigger_ticket: Option<i64>,
    pub saved_or_diff: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BiasAuditResult {
    pub avg_win_duration_min: i64,
    pub avg_loss_duration_min: i64,
    pub disposition_ratio: f64,
    pub disposition_score: i64,
    pub disposition_severity: &'static str,
    pub revenge_incident_count: usize,
    pub lot_escalation_count: usize,
    pub revenge_score: i64,
    pub revenge_severity: &'static str,
    pub fomo_trade_count: usize,
    pub fomo_score: i64,
    pub fomo_severity: &'static str,
    pub anchored_trade_count: usize,
    pub anchoring_score: i64,
    pub anchoring_severity: &'static str,
    pub overall_discipline_score: i64,
    pub actual_total_pnl: f64,
    pub shadow_total_pnl: f64,
    pub delta_total_pnl: f64,
    pub total_trades: usize,
    pub violation_count: usize,
    pub discipline_rate: i64,
    pub replay_verified_count: usize,
    pub heuristic_count: usize,
    pub comparisons: Vec<BiasComparisonRaw>,
}

#[inline]
fn js_round(x: f64) -> i64 {
    (x + 0.5).floor() as i64
}

#[inline]
fn round2(x: f64) -> f64 {
    if !x.is_finite() {
        return 0.0;
    }
    let scaled = (x * 100.0).round() / 100.0;
    if scaled == 0.0 {
        0.0
    } else {
        scaled
    }
}

#[inline]
fn calc_duration_min(open_ms: f64, close_ms: f64) -> i64 {
    if open_ms <= 0.0 || close_ms <= open_ms {
        1
    } else {
        js_round((close_ms - open_ms) / 60_000.0).max(1)
    }
}

#[inline]
fn is_significantly_before_tp(t: &PackedBiasTrade) -> bool {
    if t.tp <= 0.0 || t.open_price == 0.0 || t.close_price == 0.0 {
        return false;
    }
    if t.is_buy {
        let total = t.tp - t.open_price;
        let gained = t.close_price - t.open_price;
        total > 0.0 && gained > 0.0 && (gained / total) < 0.65
    } else {
        let total = t.open_price - t.tp;
        let gained = t.open_price - t.close_price;
        total > 0.0 && gained > 0.0 && (gained / total) < 0.65
    }
}

#[inline]
fn calc_predefined_sl_loss(t: &PackedBiasTrade, actual_loss: f64) -> f64 {
    if t.sl > 0.0 && t.open_price != 0.0 && t.close_price != 0.0 {
        let planned_sl = (t.sl - t.open_price).abs();
        let actual_dist = (t.close_price - t.open_price).abs();
        if actual_dist > planned_sl && planned_sl > 0.0 {
            return actual_loss * (planned_sl / actual_dist);
        }
    }
    actual_loss * 0.55
}

pub fn analyze_bias_packed(flat: &[f64]) -> Result<BiasAuditResult, String> {
    if flat.len() % BIAS_TRADE_STRIDE != 0 {
        return Err("Invalid packed bias trade buffer length".to_string());
    }
    let count = flat.len() / BIAS_TRADE_STRIDE;
    let mut trades = Vec::with_capacity(count);
    for chunk in flat.chunks_exact(BIAS_TRADE_STRIDE) {
        let orig_idx = chunk[0].max(0.0) as usize;
        let ticket = chunk[1] as i64;
        let open_ms = if chunk[2].is_finite() { chunk[2] } else { 0.0 };
        let close_ms = if chunk[3].is_finite() { chunk[3] } else { 0.0 };
        let sort_ms = if chunk[4].is_finite() { chunk[4] } else { 0.0 };
        let volume = if chunk[5].is_finite() { chunk[5] } else { 0.0 };
        let open_price = if chunk[6].is_finite() { chunk[6] } else { 0.0 };
        let close_price = if chunk[7].is_finite() { chunk[7] } else { 0.0 };
        let sl = if chunk[8].is_finite() { chunk[8] } else { 0.0 };
        let tp = if chunk[9].is_finite() { chunk[9] } else { 0.0 };
        let is_buy = chunk[10] >= 0.5;
        let net_pnl = if chunk[11].is_finite() { chunk[11] } else { 0.0 };
        let cf_shadow_pnl = if chunk[12].is_finite() { chunk[12] } else { 0.0 };
        let cf_verdict = chunk[13] as i32;
        let journal_flags = chunk[14].max(0.0) as u32;
        trades.push(PackedBiasTrade {
            orig_idx,
            ticket,
            open_ms,
            close_ms,
            sort_ms,
            volume,
            open_price,
            close_price,
            sl,
            tp,
            is_buy,
            net_pnl,
            cf_shadow_pnl,
            cf_verdict,
            journal_flags,
        });
    }

    // Match JS Array.prototype.sort stable order on `openTime || closeTime`
    trades.sort_by(|a, b| {
        a.sort_ms
            .total_cmp(&b.sort_ms)
            .then_with(|| a.orig_idx.cmp(&b.orig_idx))
    });

    let mut win_sum = 0i64;
    let mut win_cnt = 0i64;
    let mut loss_sum = 0i64;
    let mut loss_cnt = 0i64;
    let mut durations = Vec::with_capacity(count);
    for t in &trades {
        let dur = calc_duration_min(t.open_ms, t.close_ms);
        durations.push(dur);
        if t.net_pnl > 0.01 {
            win_sum += dur;
            win_cnt += 1;
        } else if t.net_pnl < -0.01 {
            loss_sum += dur;
            loss_cnt += 1;
        }
    }

    let avg_win_duration_min = if count == 0 {
        0
    } else if win_cnt > 0 {
        js_round(win_sum as f64 / win_cnt as f64)
    } else {
        30
    };
    let avg_loss_duration_min = if count == 0 {
        0
    } else if loss_cnt > 0 {
        js_round(loss_sum as f64 / loss_cnt as f64)
    } else {
        30
    };

    let disposition_ratio = if avg_win_duration_min > 0 {
        round2(avg_loss_duration_min as f64 / avg_win_duration_min as f64)
    } else {
        1.0
    };

    let (disposition_severity, disposition_score) = if disposition_ratio > 2.0 {
        ("severe", js_round(disposition_ratio * 35.0).min(100))
    } else if disposition_ratio > 1.25 {
        ("moderate", js_round(disposition_ratio * 30.0).min(65))
    } else {
        ("low", js_round(disposition_ratio * 15.0).max(5))
    };

    // O(N log N) revenge lookup matching strict `prevCloseMs > mostRecentLossCloseMs` semantics:
    // sort losing trades by `(close_ms, sorted_idx)` ascending.
    #[derive(Clone, Copy)]
    struct LossClose {
        close_ms: f64,
        sorted_idx: usize,
        ticket: i64,
        volume: f64,
    }
    let mut loss_closes: Vec<LossClose> = Vec::with_capacity(loss_cnt as usize);
    for (idx, t) in trades.iter().enumerate() {
        if t.close_ms > 0.0 && t.net_pnl < -0.01 {
            loss_closes.push(LossClose {
                close_ms: t.close_ms,
                sorted_idx: idx,
                ticket: t.ticket,
                volume: t.volume,
            });
        }
    }
    loss_closes.sort_by(|a, b| {
        a.close_ms
            .total_cmp(&b.close_ms)
            .then_with(|| a.sorted_idx.cmp(&b.sorted_idx))
    });

    let n = trades.len();
    let mut revenge_flags = vec![false; n];
    let mut revenge_meta: Vec<Option<(i64, i64)>> = vec![None; n];
    let mut revenge_incident_count = 0usize;
    let mut lot_escalation_count = 0usize;

    for (i, current) in trades.iter().enumerate() {
        let explicit_revenge = (current.journal_flags & JFLAG_REVENGE) != 0;
        let curr_open_ms = current.sort_ms;

        let ub = loss_closes.partition_point(|lc| lc.close_ms <= curr_open_ms);
        let mut chosen: Option<LossClose> = None;
        if ub > 0 {
            let mut k = ub;
            while k > 0 {
                k -= 1;
                if loss_closes[k].ticket != current.ticket {
                    let target_close = loss_closes[k].close_ms;
                    let mut best = loss_closes[k];
                    let mut m = k;
                    while m > 0 {
                        m -= 1;
                        if loss_closes[m].close_ms != target_close {
                            break;
                        }
                        if loss_closes[m].ticket != current.ticket {
                            best = loss_closes[m];
                        }
                    }
                    chosen = Some(best);
                    break;
                }
            }
        }

        let mut time_revenge = false;
        if let Some(loss) = chosen {
            let diff_min = (curr_open_ms - loss.close_ms) / 60_000.0;
            if diff_min <= 15.0 {
                time_revenge = true;
                revenge_meta[i] = Some((js_round(diff_min).max(0), loss.ticket));
                if current.volume >= round2(loss.volume * 1.25) {
                    lot_escalation_count += 1;
                }
            }
        }

        if explicit_revenge || time_revenge {
            revenge_incident_count += 1;
            revenge_flags[i] = true;
        }
    }

    let revenge_rate = if n > 0 {
        revenge_incident_count as f64 / n as f64
    } else {
        0.0
    };
    let revenge_score =
        js_round(revenge_rate * 180.0 + (lot_escalation_count as f64) * 15.0).min(100);
    let revenge_severity = if revenge_score > 50 {
        "severe"
    } else if revenge_score > 25 {
        "moderate"
    } else {
        "low"
    };

    let mut fomo_flags = vec![false; n];
    let mut fomo_trade_count = 0usize;
    let mut anchor_flags = vec![false; n];
    let mut anchored_trade_count = 0usize;

    for (i, t) in trades.iter().enumerate() {
        let dur = durations[i];
        let explicit_fomo = (t.journal_flags & JFLAG_FOMO) != 0;
        let missing_bracket = t.sl <= 0.0 || t.tp <= 0.0;
        if explicit_fomo || (dur <= 3 && t.net_pnl < -10.0 && missing_bracket) {
            fomo_trade_count += 1;
            fomo_flags[i] = true;
        }
        let excessive_hold =
            t.net_pnl < -10.0 && (dur as f64) > (60.0_f64.max((avg_win_duration_min as f64) * 2.5));
        let notes_anchor = (t.journal_flags & JFLAG_ANCHOR_NOTE) != 0;
        if excessive_hold || notes_anchor {
            anchored_trade_count += 1;
            anchor_flags[i] = true;
        }
    }

    let fomo_rate = if n > 0 {
        fomo_trade_count as f64 / n as f64
    } else {
        0.0
    };
    let fomo_score = js_round(fomo_rate * 150.0).min(100);
    let fomo_severity = if fomo_score > 50 {
        "severe"
    } else if fomo_score > 20 {
        "moderate"
    } else {
        "low"
    };

    let anchoring_rate = if n > 0 {
        anchored_trade_count as f64 / n as f64
    } else {
        0.0
    };
    let anchoring_score = js_round(anchoring_rate * 160.0).min(100);
    let anchoring_severity = if anchoring_score > 50 {
        "severe"
    } else if anchoring_score > 20 {
        "moderate"
    } else {
        "low"
    };

    let penalty = (disposition_score as f64) * 0.3
        + (revenge_score as f64) * 0.3
        + (fomo_score as f64) * 0.2
        + (anchoring_score as f64) * 0.2;

    let mut actual_total_pnl = 0.0;
    let mut shadow_total_pnl = 0.0;
    let mut violation_count = 0usize;
    let mut early_exit_violation_count = 0usize;
    let mut replay_verified_count = 0usize;
    let mut heuristic_count = 0usize;
    let mut comparisons = Vec::with_capacity(n);

    for (i, t) in trades.iter().enumerate() {
        let actual_pnl = round2(t.net_pnl);
        let dur = durations[i];
        let rev_info = revenge_meta[i];
        let has_cf = t.cf_verdict != CF_NONE;
        let is_early_exit = (t.journal_flags & JFLAG_EARLY_EXIT) != 0
            || (actual_pnl > 0.0 && is_significantly_before_tp(t));

        let mut shadow_pnl = actual_pnl;
        let mut shadow_duration_min = dur;
        let mut rule_code = 0i32;
        let mut msg_kind = 0i32;
        let mut is_hypothetical = false;
        let mut is_replay_verified = false;
        let mut saved_or_diff = 0.0;

        if revenge_flags[i] {
            rule_code = 1;
            violation_count += 1;
            shadow_pnl = 0.0;
            shadow_duration_min = 0;
            is_hypothetical = !has_cf;
            is_replay_verified = has_cf;
            msg_kind = if actual_pnl < 0.0 { 1 } else { 2 };
            saved_or_diff = actual_pnl.abs();
        } else if fomo_flags[i] {
            rule_code = 2;
            violation_count += 1;
            is_hypothetical = !has_cf;
            is_replay_verified = has_cf;
            if actual_pnl < 0.0 {
                shadow_pnl = 0.0;
                shadow_duration_min = 0;
                msg_kind = 3;
                saved_or_diff = actual_pnl.abs();
            } else {
                msg_kind = 4;
            }
        } else if has_cf {
            shadow_pnl = t.cf_shadow_pnl;
            is_replay_verified = true;
            is_hypothetical = false;
            match t.cf_verdict {
                CF_PROTECTIVE_EXIT => {
                    rule_code = 3;
                    msg_kind = 5;
                }
                CF_EARLY_EXIT => {
                    rule_code = 4;
                    violation_count += 1;
                    msg_kind = 5;
                }
                CF_DISCIPLINED => {
                    if anchor_flags[i] && actual_pnl < 0.0 {
                        rule_code = 5;
                        violation_count += 1;
                        is_hypothetical = true;
                        is_replay_verified = true;
                        shadow_pnl = round2(calc_predefined_sl_loss(t, actual_pnl));
                        shadow_duration_min = avg_win_duration_min;
                        saved_or_diff = shadow_pnl - actual_pnl;
                        msg_kind = 6;
                    } else if disposition_ratio > 2.0
                        && actual_pnl < 0.0
                        && (dur as f64) > (avg_win_duration_min as f64) * 1.8
                    {
                        rule_code = 6;
                        violation_count += 1;
                        is_hypothetical = true;
                        is_replay_verified = true;
                        shadow_pnl = round2(calc_predefined_sl_loss(t, actual_pnl));
                        saved_or_diff = shadow_pnl - actual_pnl;
                        msg_kind = 7;
                    } else {
                        msg_kind = 5;
                    }
                }
                _ => {
                    msg_kind = 5;
                }
            }
        } else if is_early_exit && actual_pnl > 0.0 {
            rule_code = 4;
            violation_count += 1;
            is_hypothetical = true;
            is_replay_verified = false;
            let est = round2(actual_pnl * 1.05);
            shadow_pnl = round2(actual_pnl.max(est));
            shadow_duration_min = dur;
            saved_or_diff = shadow_pnl - actual_pnl;
            msg_kind = 8;
        } else if anchor_flags[i] && actual_pnl < 0.0 {
            rule_code = 5;
            violation_count += 1;
            is_hypothetical = true;
            is_replay_verified = false;
            shadow_pnl = round2(calc_predefined_sl_loss(t, actual_pnl));
            shadow_duration_min = avg_win_duration_min;
            saved_or_diff = shadow_pnl - actual_pnl;
            msg_kind = 6;
        } else if disposition_ratio > 2.0
            && actual_pnl < 0.0
            && (dur as f64) > (avg_win_duration_min as f64) * 1.8
        {
            rule_code = 6;
            violation_count += 1;
            is_hypothetical = true;
            is_replay_verified = false;
            shadow_pnl = round2(calc_predefined_sl_loss(t, actual_pnl));
            saved_or_diff = shadow_pnl - actual_pnl;
            msg_kind = 7;
        }

        if rule_code == 4 {
            early_exit_violation_count += 1;
        }
        if is_replay_verified {
            replay_verified_count += 1;
        }
        if is_hypothetical {
            heuristic_count += 1;
        }

        actual_total_pnl += actual_pnl;
        shadow_total_pnl += shadow_pnl;

        comparisons.push(BiasComparisonRaw {
            orig_idx: t.orig_idx,
            actual_pnl,
            shadow_pnl,
            delta_pnl: round2(shadow_pnl - actual_pnl),
            actual_duration_min: dur,
            shadow_duration_min,
            rule_code,
            msg_kind,
            is_hypothetical,
            is_replay_verified,
            cooldown_minutes: rev_info.map(|r| r.0),
            trigger_ticket: rev_info.map(|r| r.1),
            saved_or_diff,
        });
    }

    let delta_total_pnl = round2(shadow_total_pnl - actual_total_pnl);
    let discipline_rate = if n > 0 {
        js_round(((n - violation_count) as f64 / n as f64) * 100.0)
    } else {
        100
    };
    let early_exit_rate = if n > 0 {
        early_exit_violation_count as f64 / n as f64
    } else {
        0.0
    };
    let early_exit_penalty = js_round(early_exit_rate * 65.0).min(25);
    let overall_discipline_score =
        js_round(100.0 - penalty - early_exit_penalty as f64).clamp(0, 100);

    Ok(BiasAuditResult {
        avg_win_duration_min,
        avg_loss_duration_min,
        disposition_ratio,
        disposition_score,
        disposition_severity,
        revenge_incident_count,
        lot_escalation_count,
        revenge_score,
        revenge_severity,
        fomo_trade_count,
        fomo_score,
        fomo_severity,
        anchored_trade_count,
        anchoring_score,
        anchoring_severity,
        overall_discipline_score,
        actual_total_pnl: round2(actual_total_pnl),
        shadow_total_pnl: round2(shadow_total_pnl),
        delta_total_pnl,
        total_trades: n,
        violation_count,
        discipline_rate,
        replay_verified_count,
        heuristic_count,
        comparisons,
    })
}

fn json_error_ptr(msg: &str) -> *mut c_char {
    let escaped = msg.replace('\\', "\\\\").replace('"', "\\\"");
    CString::new(format!("{{\"error\":\"{escaped}\"}}"))
        .unwrap_or_default()
        .into_raw()
}

#[no_mangle]
pub unsafe extern "C" fn charterm_bias_audit_binary(
    trades_ptr: *const f64,
    trade_count: usize,
) -> *mut c_char {
    if trades_ptr.is_null() && trade_count > 0 {
        return json_error_ptr("Null trades pointer");
    }
    let slice = if trade_count == 0 {
        &[]
    } else {
        let total = match trade_count.checked_mul(BIAS_TRADE_STRIDE) {
            Some(n) => n,
            None => return json_error_ptr("Trade buffer overflow"),
        };
        std::slice::from_raw_parts(trades_ptr, total)
    };
    match analyze_bias_packed(slice) {
        Ok(res) => match serde_json::to_string(&res) {
            Ok(s) => CString::new(s)
                .unwrap_or_else(|_| CString::new("{\"error\":\"Nul in JSON\"}").unwrap())
                .into_raw(),
            Err(e) => json_error_ptr(&format!("Serialize bias audit failed: {e}")),
        },
        Err(e) => json_error_ptr(&e),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn analyzes_bias_revenge_sweep_deterministically() {
        // Loss ticket 101 closes at 1_000_000, Revenge ticket 102 opens 4 mins later with 2x lot
        let mut flat = Vec::new();
        // origIdx, ticket, openMs, closeMs, sortMs, vol, openPx, closePx, sl, tp, isBuy, netPnl, cfShadow, cfVerdict, jFlags
        flat.extend_from_slice(&[
            0.0, 101.0, 940_000.0, 1_000_000.0, 940_000.0, 0.5, 2650.0, 2640.0, 2644.0, 2660.0,
            1.0, -500.0, 0.0, 0.0, 0.0,
        ]);
        flat.extend_from_slice(&[
            1.0, 102.0, 1_240_000.0, 1_300_000.0, 1_240_000.0, 1.0, 2640.0, 2635.0, 2645.0,
            2625.0, 0.0, -200.0, 0.0, 0.0, 0.0,
        ]);
        let res = analyze_bias_packed(&flat).expect("bias audit");
        assert_eq!(res.revenge_incident_count, 1);
        assert_eq!(res.lot_escalation_count, 1);
        assert_eq!(res.comparisons[1].rule_code, 1);
        assert_eq!(res.comparisons[1].cooldown_minutes, Some(4));
        assert_eq!(res.comparisons[1].trigger_ticket, Some(101));
    }
}
