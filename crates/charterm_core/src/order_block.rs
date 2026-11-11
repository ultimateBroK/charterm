use crate::swing::SwingSeries;
use crate::types::{Bar, Direction, ObStatus, OrderBlockItem};

pub fn detect_order_blocks(
    bars: &[Bar],
    swings: &SwingSeries,
    close_mitigation: bool,
) -> Vec<OrderBlockItem> {
    let n = bars.len();
    if n < 3 {
        return Vec::new();
    }

    let swing_high_indices: Vec<usize> = (0..n).filter(|&i| swings.high_low[i] == 1).collect();
    let swing_low_indices: Vec<usize> = (0..n).filter(|&i| swings.high_low[i] == -1).collect();

    let mut ob = vec![0i8; n];
    let mut top_arr = vec![0.0f64; n];
    let mut bottom_arr = vec![0.0f64; n];
    let mut percentage = vec![0.0f64; n];
    let mut mitigated_index = vec![None::<usize>; n];
    let mut breaker = vec![false; n];
    let mut crossed = vec![false; n];

    // Bullish OB tracking
    let mut active_bullish: Vec<usize> = Vec::new();
    for close_index in 0..n {
        // Update existing bullish OBs
        let mut to_remove_bull = Vec::new();
        for &idx in &active_bullish {
            if breaker[idx] {
                if bars[close_index].high > top_arr[idx] {
                    ob[idx] = 0;
                    top_arr[idx] = 0.0;
                    bottom_arr[idx] = 0.0;
                    percentage[idx] = 0.0;
                    mitigated_index[idx] = None;
                    to_remove_bull.push(idx);
                }
            } else {
                let hit = if !close_mitigation {
                    bars[close_index].low < bottom_arr[idx]
                } else {
                    bars[close_index].open.min(bars[close_index].close) < bottom_arr[idx]
                };
                if hit {
                    breaker[idx] = true;
                    mitigated_index[idx] = Some(if close_index > 0 { close_index - 1 } else { 0 });
                }
            }
        }
        active_bullish.retain(|idx| !to_remove_bull.contains(idx));

        // Binary search last swing high < close_index
        let pos = swing_high_indices.partition_point(|&sh| sh < close_index);
        let last_top_index = if pos > 0 {
            Some(swing_high_indices[pos - 1])
        } else {
            None
        };

        if let Some(top_idx) = last_top_index {
            if bars[close_index].close > bars[top_idx].high && !crossed[top_idx] {
                crossed[top_idx] = true;
                let default_idx = if close_index > 0 { close_index - 1 } else { 0 };
                let mut ob_btm = bars[default_idx].high;
                let mut ob_top = bars[default_idx].low;
                let mut ob_idx = default_idx;

                if close_index.saturating_sub(top_idx) > 1 {
                    let start = top_idx + 1;
                    let end = close_index;
                    if end > start {
                        let mut min_val = f64::MAX;
                        let mut min_idx = start;
                        for (k, bar) in bars.iter().enumerate().take(end).skip(start) {
                            if bar.low <= min_val {
                                min_val = bar.low;
                                min_idx = k;
                            }
                        }
                        ob_btm = bars[min_idx].low;
                        ob_top = bars[min_idx].high;
                        ob_idx = min_idx;
                    }
                }

                ob[ob_idx] = 1;
                top_arr[ob_idx] = ob_top;
                bottom_arr[ob_idx] = ob_btm;

                let vol_cur = bars[close_index].get_volume();
                let vol_prev1 = if close_index >= 1 { bars[close_index - 1].get_volume() } else { 0.0 };
                let vol_prev2 = if close_index >= 2 { bars[close_index - 2].get_volume() } else { 0.0 };
                let low_vol = vol_prev2;
                let high_vol = vol_cur + vol_prev1;
                let max_vol = high_vol.max(low_vol);
                let pct = if max_vol > 0.0 {
                    (high_vol.min(low_vol) / max_vol) * 100.0
                } else {
                    100.0
                };
                percentage[ob_idx] = pct;
                active_bullish.push(ob_idx);
            }
        }
    }

    // Bearish OB tracking
    let mut active_bearish: Vec<usize> = Vec::new();
    for close_index in 0..n {
        let mut to_remove_bear = Vec::new();
        for &idx in &active_bearish {
            if breaker[idx] {
                if bars[close_index].low < bottom_arr[idx] {
                    ob[idx] = 0;
                    top_arr[idx] = 0.0;
                    bottom_arr[idx] = 0.0;
                    percentage[idx] = 0.0;
                    mitigated_index[idx] = None;
                    to_remove_bear.push(idx);
                }
            } else {
                let hit = if !close_mitigation {
                    bars[close_index].high > top_arr[idx]
                } else {
                    bars[close_index].open.max(bars[close_index].close) > top_arr[idx]
                };
                if hit {
                    breaker[idx] = true;
                    mitigated_index[idx] = Some(close_index);
                }
            }
        }
        active_bearish.retain(|idx| !to_remove_bear.contains(idx));

        let pos = swing_low_indices.partition_point(|&sl| sl < close_index);
        let last_btm_index = if pos > 0 {
            Some(swing_low_indices[pos - 1])
        } else {
            None
        };

        if let Some(btm_idx) = last_btm_index {
            if bars[close_index].close < bars[btm_idx].low && !crossed[btm_idx] {
                crossed[btm_idx] = true;
                let default_idx = if close_index > 0 { close_index - 1 } else { 0 };
                let mut ob_top = bars[default_idx].high;
                let mut ob_btm = bars[default_idx].low;
                let mut ob_idx = default_idx;

                if close_index.saturating_sub(btm_idx) > 1 {
                    let start = btm_idx + 1;
                    let end = close_index;
                    if end > start {
                        let mut max_val = f64::MIN;
                        let mut max_idx = start;
                        for (k, bar) in bars.iter().enumerate().take(end).skip(start) {
                            if bar.high >= max_val {
                                max_val = bar.high;
                                max_idx = k;
                            }
                        }
                        ob_top = bars[max_idx].high;
                        ob_btm = bars[max_idx].low;
                        ob_idx = max_idx;
                    }
                }

                ob[ob_idx] = -1;
                top_arr[ob_idx] = ob_top;
                bottom_arr[ob_idx] = ob_btm;

                let vol_cur = bars[close_index].get_volume();
                let vol_prev1 = if close_index >= 1 { bars[close_index - 1].get_volume() } else { 0.0 };
                let vol_prev2 = if close_index >= 2 { bars[close_index - 2].get_volume() } else { 0.0 };
                let low_vol = vol_cur + vol_prev1;
                let high_vol = vol_prev2;
                let max_vol = high_vol.max(low_vol);
                let pct = if max_vol > 0.0 {
                    (high_vol.min(low_vol) / max_vol) * 100.0
                } else {
                    100.0
                };
                percentage[ob_idx] = pct;
                active_bearish.push(ob_idx);
            }
        }
    }

    let mut items = Vec::new();
    for i in 0..n {
        if ob[i] == 0 {
            continue;
        }

        let direction = if ob[i] == 1 {
            Direction::Bull
        } else {
            Direction::Bear
        };

        let status = if mitigated_index[i].is_some() {
            ObStatus::Invalidated
        } else {
            ObStatus::Active
        };

        items.push(OrderBlockItem {
            id: format!("ob-{}", i),
            index: i,
            time: Some(bars[i].get_time(i)),
            direction,
            top: top_arr[i],
            bottom: bottom_arr[i],
            status,
            percentage: percentage[i],
            mitigated_index: mitigated_index[i],
        });
    }

    items
}
