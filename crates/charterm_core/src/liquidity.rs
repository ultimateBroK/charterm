use crate::swing::SwingSeries;
use crate::types::{Bar, LiquidityItem, LiquiditySide};

pub fn detect_liquidity(
    bars: &[Bar],
    swings: &SwingSeries,
    range_percent: f64,
) -> Vec<LiquidityItem> {
    let n = bars.len();
    if n < 2 || swings.points.len() < 2 {
        return Vec::new();
    }

    let mut min_low = f64::MAX;
    let mut max_high = f64::MIN;
    for b in bars {
        if b.low < min_low {
            min_low = b.low;
        }
        if b.high > max_high {
            max_high = b.high;
        }
    }

    let pip_range = (max_high - min_low) * range_percent;
    if pip_range <= 0.0 {
        return Vec::new();
    }

    let mut shl_hl = swings.high_low.clone();
    let shl_level = &swings.level;

    let mut items = Vec::new();

    // 1. Process bullish / buy-side liquidity (swing highs)
    let bull_indices: Vec<usize> = (0..n).filter(|&i| shl_hl[i] == 1).collect();
    for &i in &bull_indices {
        if shl_hl[i] != 1 {
            continue;
        }

        let high_level = shl_level[i];
        let range_low = high_level - pip_range;
        let range_high = high_level + pip_range;
        let mut group_levels = vec![high_level];
        let mut group_end = i;

        // Find swept index: first candle after i where high >= range_high
        let mut swept_idx = 0usize;
        for (j, bar) in bars.iter().enumerate().skip(i + 1) {
            if bar.high >= range_high {
                swept_idx = j;
                break;
            }
        }

        for &j in &bull_indices {
            if j <= i {
                continue;
            }
            if swept_idx > 0 && j >= swept_idx {
                break;
            }
            if shl_hl[j] == 1 && shl_level[j] >= range_low && shl_level[j] <= range_high {
                group_levels.push(shl_level[j]);
                group_end = j;
                shl_hl[j] = 0; // mark used
            }
        }

        if group_levels.len() > 1 {
            let avg_level = group_levels.iter().sum::<f64>() / (group_levels.len() as f64);
            items.push(LiquidityItem {
                side: LiquiditySide::BuySide,
                index: i,
                time: Some(bars[i].get_time(i)),
                level: avg_level,
                swept: swept_idx > 0,
                end_index: Some(group_end),
            });
        }
    }

    // 2. Process bearish / sell-side liquidity (swing lows)
    let bear_indices: Vec<usize> = (0..n).filter(|&i| shl_hl[i] == -1).collect();
    for &i in &bear_indices {
        if shl_hl[i] != -1 {
            continue;
        }

        let low_level = shl_level[i];
        let range_low = low_level - pip_range;
        let range_high = low_level + pip_range;
        let mut group_levels = vec![low_level];
        let mut group_end = i;

        let mut swept_idx = 0usize;
        for (j, bar) in bars.iter().enumerate().skip(i + 1) {
            if bar.low <= range_low {
                swept_idx = j;
                break;
            }
        }

        for &j in &bear_indices {
            if j <= i {
                continue;
            }
            if swept_idx > 0 && j >= swept_idx {
                break;
            }
            if shl_hl[j] == -1 && shl_level[j] >= range_low && shl_level[j] <= range_high {
                group_levels.push(shl_level[j]);
                group_end = j;
                shl_hl[j] = 0;
            }
        }

        if group_levels.len() > 1 {
            let avg_level = group_levels.iter().sum::<f64>() / (group_levels.len() as f64);
            items.push(LiquidityItem {
                side: LiquiditySide::SellSide,
                index: i,
                time: Some(bars[i].get_time(i)),
                level: avg_level,
                swept: swept_idx > 0,
                end_index: Some(group_end),
            });
        }
    }

    items
}
