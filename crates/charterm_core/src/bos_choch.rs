use crate::swing::SwingSeries;
use crate::types::{Bar, BosChochItem, BosType, Direction};

pub fn detect_bos_choch(
    bars: &[Bar],
    swings: &SwingSeries,
    close_break: bool,
) -> Vec<BosChochItem> {
    let n = bars.len();
    if n < 4 || swings.points.len() < 4 {
        return Vec::new();
    }

    let mut bos = vec![0i8; n];
    let mut choch = vec![0i8; n];
    let mut level = vec![0.0f64; n];

    let mut level_order: Vec<f64> = Vec::new();
    let mut hl_order: Vec<i8> = Vec::new();
    let mut last_positions: Vec<usize> = Vec::new();

    for i in 0..n {
        if swings.high_low[i] != 0 {
            level_order.push(swings.level[i]);
            hl_order.push(swings.high_low[i]);

            let k = level_order.len();
            if k >= 4 {
                let target_pos = last_positions[last_positions.len() - 2];
                let l_prev4 = level_order[k - 4];
                let l_prev3 = level_order[k - 3];
                let l_prev2 = level_order[k - 2];
                let l_curr = level_order[k - 1];

                let hl4 = &hl_order[(k - 4)..k];

                // Bullish BOS
                if hl4 == [-1, 1, -1, 1] && (l_prev4 < l_prev2 && l_prev2 < l_prev3 && l_prev3 < l_curr) {
                    bos[target_pos] = 1;
                    level[target_pos] = l_prev3;
                }
                // Bearish BOS
                else if hl4 == [1, -1, 1, -1] && (l_prev4 > l_prev2 && l_prev2 > l_prev3 && l_prev3 > l_curr) {
                    bos[target_pos] = -1;
                    level[target_pos] = l_prev3;
                }
                // Bullish CHOCH
                else if hl4 == [-1, 1, -1, 1] && (l_curr > l_prev3 && l_prev3 > l_prev4 && l_prev4 > l_prev2) {
                    choch[target_pos] = 1;
                    level[target_pos] = l_prev3;
                }
                // Bearish CHOCH
                else if hl4 == [1, -1, 1, -1] && (l_curr < l_prev3 && l_prev3 < l_prev4 && l_prev4 < l_prev2) {
                    choch[target_pos] = -1;
                    level[target_pos] = l_prev3;
                }
            }

            last_positions.push(i);
        }
    }

    // Resolve broken indices
    let mut broken = vec![0usize; n];
    for i in 0..n {
        let is_bos = bos[i] != 0;
        let is_choch = choch[i] != 0;
        if !is_bos && !is_choch {
            continue;
        }

        let is_bull = bos[i] == 1 || choch[i] == 1;
        let target_level = level[i];

        let mut found_break = false;
        let mut break_idx = 0;

        for j in (i + 2)..n {
            let b = &bars[j];
            let check_val = if close_break {
                b.close
            } else if is_bull {
                b.high
            } else {
                b.low
            };

            if (is_bull && check_val > target_level) || (!is_bull && check_val < target_level) {
                found_break = true;
                break_idx = j;
                break;
            }
        }

        if found_break {
            broken[i] = break_idx;
            // Invalidate any earlier conflicting structures that spanned past this break
            for k in 0..i {
                if (bos[k] != 0 || choch[k] != 0) && broken[k] >= break_idx {
                    bos[k] = 0;
                    choch[k] = 0;
                    level[k] = 0.0;
                }
            }
        } else {
            // Remove unconfirmed/unbroken structures
            bos[i] = 0;
            choch[i] = 0;
            level[i] = 0.0;
        }
    }

    // Build items
    let mut items = Vec::new();
    for i in 0..n {
        let is_bos = bos[i] != 0;
        let is_choch = choch[i] != 0;
        if !is_bos && !is_choch {
            continue;
        }

        let direction = if bos[i] == 1 || choch[i] == 1 {
            Direction::Bull
        } else {
            Direction::Bear
        };

        let event_type = if is_bos {
            BosType::Bos
        } else {
            BosType::Choch
        };

        let broken_index = if broken[i] > 0 {
            Some(broken[i])
        } else {
            None
        };

        items.push(BosChochItem {
            event_type,
            direction,
            index: i,
            time: Some(bars[i].get_time(i)),
            level: level[i],
            broken_index,
        });
    }

    items
}
