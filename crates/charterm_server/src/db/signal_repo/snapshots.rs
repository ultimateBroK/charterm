use super::*;

use crate::market::signal_lifecycle::merge_ohlc_sources;

#[allow(clippy::too_many_arguments)]
pub fn resolve_candles_for_signal_snapshot(
    candle_db: Option<&CandleDb>,
    symbol: &str,
    base_timeframe: &str,
    target_timeframe: &str,
    anchor_start_ms: i64,
    anchor_end_ms: i64,
    reference_entry_price: Option<f64>,
    ltf_bars: &[CandleBar],
    live_bar: Option<&LiveBarLike>,
    source: Option<HistoricalCandleSource>,
) -> Vec<TradingCandle> {
    let sym = symbol.to_uppercase();
    let base_tf = normalize_timeframe(base_timeframe);
    let target_tf = normalize_timeframe(target_timeframe);
    let target_ms = timeframe_ms(&target_tf).max(60_000);
    let from_ts = (anchor_start_ms - ((SNAPSHOT_PRE_BARS + 8) as i64) * target_ms).max(0);
    let to_ts = anchor_end_ms + ((SNAPSHOT_POST_BARS + 6) as i64) * target_ms;
    let now_ms = chrono::Utc::now().timestamp_millis().max(to_ts);

    let mut historical_base = Vec::new();
    let mut historical_target = Vec::new();
    if let (Some(cdb), Some(src)) = (candle_db, source) {
        if let Ok(res) = cdb.query_candles_strict_source(
            &QueryCandlesFilter {
                symbol: &sym,
                timeframe: &base_tf,
                from_ts: Some(from_ts),
                to_ts: Some(to_ts),
                before_ts: None,
                limit: None,
                now_ms,
            },
            src,
            1,
        ) {
            historical_base = res.bars;
        }
        if target_tf != base_tf {
            if let Ok(res) = cdb.query_candles_strict_source(
                &QueryCandlesFilter {
                    symbol: &sym,
                    timeframe: &target_tf,
                    from_ts: Some(from_ts),
                    to_ts: Some(to_ts),
                    before_ts: None,
                    limit: None,
                    now_ms,
                },
                src,
                1,
            ) {
                historical_target = res.bars;
            }
        }
    }

    let combined_base = merge_ohlc_sources(&historical_base, ltf_bars, live_bar, reference_entry_price);
    if target_tf == base_tf {
        return ohlc_bars_to_trading_candles(&combined_base, reference_entry_price);
    }

    let resampled = resample_ohlc_bars(&combined_base, &target_tf, &sym);
    let merged_higher = merge_ohlc_sources(&historical_target, &resampled, None, reference_entry_price);
    ohlc_bars_to_trading_candles(&merged_higher, reference_entry_price)
}

pub(super) fn capture_milestone_snapshots_if_needed(
    prev: Option<&TrackedSignalRecord>,
    mut next: TrackedSignalRecord,
    ltf_bars: &[CandleBar],
    live_bar: Option<&LiveBarLike>,
    now_ms: i64,
    candle_db: Option<&CandleDb>,
) -> TrackedSignalRecord {
    if next.source == "shadow" {
        return next;
    }

    let mut bundle = parse_snapshot_bundle(
        next.snapshot_json
            .as_deref()
            .or_else(|| prev.and_then(|p| p.snapshot_json.as_deref())),
    );
    let mut changed = false;

    let ref_entry = next.entry_filled_price.unwrap_or(next.entry_price);
    let hold_start_ms = next.entry_filled_at.unwrap_or(next.confirmed_bar_time);
    let (_, rr_tp1, _) = compute_signal_r_multiples(&next);

    struct Target {
        milestone: &'static str,
        captured_at: i64,
        price: f64,
        realized_rr: f64,
        post_bars: usize,
    }
    let mut targets = Vec::new();
    if let Some(tp1_at) = next.tp1_hit_at {
        if !bundle.as_ref().is_some_and(|b| b.captures.contains_key("TP1_HIT")) {
            targets.push(Target {
                milestone: "TP1_HIT",
                captured_at: tp1_at,
                price: next.take_profit1,
                realized_rr: rr_tp1,
                post_bars: if next.status == "TP1_HIT" { 0 } else { 2 },
            });
        }
    }
    if matches!(next.status.as_str(), "TP2_HIT" | "BE_HIT" | "SL_HIT")
        && !bundle.as_ref().is_some_and(|b| b.captures.contains_key(&next.status))
    {
        let hit_ms = next
            .hit_time
            .as_deref()
            .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
            .map(|dt| dt.timestamp_millis())
            .filter(|t| *t > 0)
            .unwrap_or(now_ms);
        let fallback_px = match next.status.as_str() {
            "TP2_HIT" => next.take_profit2,
            "BE_HIT" => ref_entry,
            _ => next.stop_loss,
        };
        let milestone_static = match next.status.as_str() {
            "TP2_HIT" => "TP2_HIT",
            "BE_HIT" => "BE_HIT",
            _ => "SL_HIT",
        };
        targets.push(Target {
            milestone: milestone_static,
            captured_at: hit_ms,
            price: next.hit_price.unwrap_or(fallback_px),
            realized_rr: next.realized_rr.unwrap_or(if next.status == "SL_HIT" { -1.0 } else { 0.0 }),
            post_bars: SNAPSHOT_POST_BARS,
        });
    }

    let snapshot_source = resolve_signal_candle_source(&next);
    for target in targets {
        let pan = select_panoramic_timeframe(&next.timeframe, next.confirmed_bar_time, target.captured_at);
        let candles = resolve_candles_for_signal_snapshot(
            candle_db,
            &next.symbol,
            &next.timeframe,
            &pan.timeframe,
            next.confirmed_bar_time,
            target.captured_at,
            Some(ref_entry),
            ltf_bars,
            live_bar,
            snapshot_source,
        );
        if candles.is_empty() {
            continue;
        }
        if let Some(capture) = build_milestone_snapshot(
            target.milestone,
            target.captured_at,
            &next.timeframe,
            &pan.timeframe,
            pan.auto_upgraded,
            next.confirmed_bar_time,
            hold_start_ms,
            target.price,
            target.realized_rr,
            &candles,
            Some(target.post_bars),
        ) {
            bundle = Some(merge_snapshot_into_bundle(bundle, capture));
            changed = true;
        }
    }

    if changed {
        if let Some(ref b) = bundle {
            if let Ok(json_str) = serde_json::to_string(b) {
                next.snapshot_json = Some(json_str);
            }
        }
    }
    next
}
