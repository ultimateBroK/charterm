use crate::types::Bar;

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct SwingPoint {
    pub index: usize,
    pub is_high: bool, // true for High (1), false for Low (-1)
    pub level: f64,
}

#[derive(Debug, Clone)]
pub struct SwingSeries {
    pub high_low: Vec<i8>,   // 1 for High, -1 for Low, 0 for none
    pub level: Vec<f64>,
    pub points: Vec<SwingPoint>,
}

pub fn detect_swings(bars: &[Bar], swing_length: usize) -> SwingSeries {
    let n = bars.len();
    let mut high_low = vec![0i8; n];
    let mut level = vec![0.0f64; n];

    if n < swing_length * 2 + 1 {
        return SwingSeries {
            high_low,
            level,
            points: Vec::new(),
        };
    }

    let l = swing_length;

    // 1. Identify raw local swing highs and lows
    for i in l..(n - l) {
        let cur_h = bars[i].high;
        let cur_l = bars[i].low;

        let mut is_high = true;
        let mut is_low = true;

        for j in (i - l)..=(i + l) {
            if j == i {
                continue;
            }
            if bars[j].high > cur_h {
                is_high = false;
            }
            if bars[j].low < cur_l {
                is_low = false;
            }
            if !is_high && !is_low {
                break;
            }
        }

        if is_high {
            high_low[i] = 1;
            level[i] = cur_h;
        } else if is_low {
            high_low[i] = -1;
            level[i] = cur_l;
        }
    }

    // 2. Collapse consecutive same-type swings (keeping extreme)
    let mut positions: Vec<usize> = (0..n).filter(|&i| high_low[i] != 0).collect();

    loop {
        if positions.len() < 2 {
            break;
        }

        let mut to_remove = vec![false; positions.len()];
        let mut removed_any = false;

        for idx in 0..(positions.len() - 1) {
            let p1 = positions[idx];
            let p2 = positions[idx + 1];

            if high_low[p1] == 1 && high_low[p2] == 1 {
                // Both highs: keep the higher one
                if bars[p1].high < bars[p2].high {
                    to_remove[idx] = true;
                } else {
                    to_remove[idx + 1] = true;
                }
                removed_any = true;
            } else if high_low[p1] == -1 && high_low[p2] == -1 {
                // Both lows: keep the lower one
                if bars[p1].low > bars[p2].low {
                    to_remove[idx] = true;
                } else {
                    to_remove[idx + 1] = true;
                }
                removed_any = true;
            }
        }

        if !removed_any {
            break;
        }

        for (k, &rem) in to_remove.iter().enumerate() {
            if rem {
                let p = positions[k];
                high_low[p] = 0;
                level[p] = 0.0;
            }
        }

        positions = (0..n).filter(|&i| high_low[i] != 0).collect();
    }

    let mut points = Vec::with_capacity(positions.len());
    for &p in &positions {
        points.push(SwingPoint {
            index: p,
            is_high: high_low[p] == 1,
            level: level[p],
        });
    }

    SwingSeries {
        high_low,
        level,
        points,
    }
}
