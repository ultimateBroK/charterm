use super::*;

pub fn evaluate_pre_trade_safety(cfg: &SafetyConfig, input: &SafetyCheckInput) -> SafetyVerdict {
    // Risk-reducing exits ALWAYS bypass kill switch and opening-only rails.
    // Strictly require reduce_only (close_position without reduce_only must NOT bypass).
    if input.reduce_only {
        return SafetyVerdict::Allow;
    }

    if let Err(reason) = validate_safety_config(cfg) {
        return SafetyVerdict::Block {
            code: "SAFETY_CONFIG_INVALID",
            status: 503,
            reason,
        };
    }

    if cfg.kill_switch {
        return SafetyVerdict::Block {
            code: "KILL_SWITCH_ACTIVE",
            status: 423,
            reason: "Execution kill switch is active; only reduce-only/close orders are allowed."
                .to_string(),
        };
    }

    if matches!(
        input.quote_status,
        FeedStatus::Disconnected | FeedStatus::Stale | FeedStatus::MarketClosed | FeedStatus::Replay
    ) {
        return SafetyVerdict::Block {
            code: "STALE_QUOTE",
            status: 503,
            reason: format!("Live quote unavailable (status: {:?}).", input.quote_status),
        };
    }
    match input.quote_age_ms {
        None => {
            return SafetyVerdict::Block {
                code: "STALE_QUOTE",
                status: 503,
                reason: "Missing live quote timestamp/age.".to_string(),
            };
        }
        Some(age) if age < 0 || age > cfg.max_quote_age_ms => {
            return SafetyVerdict::Block {
                code: "STALE_QUOTE",
                status: 503,
                reason: format!(
                    "Quote age ({age}ms) exceeds maxQuoteAgeMs ({}ms).",
                    cfg.max_quote_age_ms
                ),
            };
        }
        Some(_) => {}
    }

    let spread = match input.spread_bps {
        Some(v) => v,
        None => {
            return SafetyVerdict::Block {
                code: "ABNORMAL_SPREAD",
                status: 503,
                reason: "Missing live bid/ask spread reading.".to_string(),
            };
        }
    };
    if !spread.is_finite() || spread < 0.0 {
        return SafetyVerdict::Block {
            code: "ABNORMAL_SPREAD",
            status: 422,
            reason: "Invalid spread reading.".to_string(),
        };
    }
    if spread > cfg.max_spread_bps {
        return SafetyVerdict::Block {
            code: "ABNORMAL_SPREAD",
            status: 422,
            reason: format!(
                "Spread ({spread:.2} bps) exceeds maxSpreadBps ({:.2} bps).",
                cfg.max_spread_bps
            ),
        };
    }

    if let Some(req_px) = input.requested_price {
        if !req_px.is_finite() || req_px <= 0.0 {
            return SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                status: 422,
                reason: "Requested price must be finite and positive.".to_string(),
            };
        }
        let Some(ref_px) = input.reference_price else {
            return SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                status: 422,
                reason: "Missing live reference price for deviation check.".to_string(),
            };
        };
        if !ref_px.is_finite() || ref_px <= 0.0 {
            return SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                status: 422,
                reason: "Reference price must be finite and positive.".to_string(),
            };
        }
        let dev_bps = ((req_px - ref_px).abs() / ref_px) * 10_000.0;
        if !dev_bps.is_finite() || dev_bps > cfg.max_deviation_bps {
            return SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                status: 422,
                reason: format!(
                    "Price deviation ({dev_bps:.2} bps) exceeds maxDeviationBps ({:.2} bps).",
                    cfg.max_deviation_bps
                ),
            };
        }
    } else if let Some(ref_px) = input.reference_price {
        if !ref_px.is_finite() || ref_px <= 0.0 {
            return SafetyVerdict::Block {
                code: "PRICE_DEVIATION",
                status: 422,
                reason: "Reference price must be finite and positive.".to_string(),
            };
        }
    }

    let daily_loss = match input.daily_loss_used_pct {
        Some(v) => v,
        None => {
            return SafetyVerdict::Block {
                code: "DAILY_LOSS_CAP",
                status: 403,
                reason: "Missing account daily loss usage metric.".to_string(),
            };
        }
    };
    if !daily_loss.is_finite() || daily_loss < 0.0 {
        return SafetyVerdict::Block {
            code: "DAILY_LOSS_CAP",
            status: 403,
            reason: "Invalid daily loss metric.".to_string(),
        };
    }
    if daily_loss >= cfg.max_daily_loss_pct {
        return SafetyVerdict::Block {
            code: "DAILY_LOSS_CAP",
            status: 403,
            reason: format!(
                "Daily loss used ({daily_loss:.2}%) reached maxDailyLossPct ({:.2}%).",
                cfg.max_daily_loss_pct
            ),
        };
    }

    let (open, order) = match (input.open_risk_pct, input.order_risk_pct) {
        (Some(o), Some(r)) => (o, r),
        _ => {
            return SafetyVerdict::Block {
                code: "OPEN_RISK_CAP",
                status: 403,
                reason: "Missing open or order risk metric (attach SL leg and refresh account equity).".to_string(),
            };
        }
    };
    if !open.is_finite() || open < 0.0 || !order.is_finite() || order < 0.0 {
        return SafetyVerdict::Block {
            code: "OPEN_RISK_CAP",
            status: 403,
            reason: "Invalid open/order risk metric.".to_string(),
        };
    }
    let projected = open + order;
    if !projected.is_finite() || projected > cfg.max_open_risk_pct {
        return SafetyVerdict::Block {
            code: "OPEN_RISK_CAP",
            status: 403,
            reason: format!(
                "Projected open risk ({projected:.2}%) exceeds maxOpenRiskPct ({:.2}%).",
                cfg.max_open_risk_pct
            ),
        };
    }

    SafetyVerdict::Allow
}
