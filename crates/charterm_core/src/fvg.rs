use crate::types::{Bar, Direction, FvgItem};

pub fn detect_fvg(bars: &[Bar], join_consecutive: bool) -> Vec<FvgItem> {
    let n = bars.len();
    if n < 3 {
        return Vec::new();
    }

    let mut items = Vec::new();

    for i in 1..n - 1 {
        let prev = &bars[i - 1];
        let curr = &bars[i];
        let next = &bars[i + 1];

        let bullish = curr.close > curr.open && prev.high < next.low;
        let bearish = curr.close < curr.open && prev.low > next.high;

        if !bullish && !bearish {
            continue;
        }

        let direction = if bullish { Direction::Bull } else { Direction::Bear };
        let top = if bullish { next.low } else { prev.low };
        let bottom = if bullish { prev.high } else { next.high };

        // Mitigation search from i + 2 forward
        let mut mitigated = false;
        let mut mitigated_index = None;

        for j in (i + 2)..n {
            let b = &bars[j];
            if bullish {
                if b.low <= top {
                    mitigated = true;
                    mitigated_index = Some(j);
                    break;
                }
            } else {
                if b.high >= bottom {
                    mitigated = true;
                    mitigated_index = Some(j);
                    break;
                }
            }
        }

        items.push(FvgItem {
            id: format!("fvg-{}", i),
            index: i,
            time: Some(curr.get_time(i)),
            direction,
            top,
            bottom,
            mitigated,
            mitigated_index,
        });
    }

    if join_consecutive && items.len() > 1 {
        let mut merged: Vec<FvgItem> = Vec::with_capacity(items.len());
        for item in items {
            if let Some(last) = merged.last_mut() {
                if last.direction == item.direction && item.index == last.index + 1 {
                    last.top = last.top.max(item.top);
                    last.bottom = last.bottom.min(item.bottom);
                    last.mitigated = last.mitigated || item.mitigated;
                    if last.mitigated_index.is_none() {
                        last.mitigated_index = item.mitigated_index;
                    }
                    continue;
                }
            }
            merged.push(item);
        }
        return merged;
    }

    items
}
