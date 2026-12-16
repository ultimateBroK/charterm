use charterm_core::forecast::{run_forecast, ForecastConfig};
use charterm_core::types::Bar;
use rusqlite::{params, Connection, OpenFlags};
use std::time::Instant;

fn load_bars(conn: &Connection, symbol: &str, timeframe: &str, limit: usize) -> Vec<Bar> {
    let mut stmt = conn
        .prepare(
            "SELECT timestamp, open, high, low, close, volume
             FROM historical_candles
             WHERE symbol = ?1 AND timeframe = ?2
             GROUP BY timestamp
             ORDER BY timestamp DESC
             LIMIT ?3",
        )
        .expect("prepare candle query");

    let mut rows: Vec<Bar> = stmt
        .query_map(params![symbol, timeframe, limit as i64], |row| {
            let ts: i64 = row.get(0)?;
            Ok(Bar {
                time: Some((ts as f64) / 1000.0),
                open: row.get(1)?,
                high: row.get(2)?,
                low: row.get(3)?,
                close: row.get(4)?,
                volume: row.get::<_, Option<f64>>(5)?,
            })
        })
        .expect("query candles")
        .filter_map(Result::ok)
        .collect();

    rows.reverse();
    rows
}

fn main() {
    let db_path = std::env::args()
        .nth(1)
        .unwrap_or_else(|| "data/market-history.sqlite".to_string());

    let conn = Connection::open_with_flags(&db_path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .unwrap_or_else(|e| panic!("failed to open {db_path}: {e}"));

    let symbols = ["XAUUSD", "BTCUSD", "EURUSD", "NAS100"];
    let timeframes = ["m5", "m15", "h1"];
    let cfg = ForecastConfig::default();

    println!(
        "{:<8} {:<4} {:>6} {:>7} {:>7} {:>7} {:>7} {:>7} {:>7} {:>6} {:>6} {:>6} {:>6} {:>7}",
        "Symbol",
        "TF",
        "Bars",
        "BaseUp",
        "DirAcc",
        "MomAcc",
        "Brier",
        "PinML",
        "PinRW",
        "P50Hit",
        "Sigs",
        "SigPF",
        "TPExp",
        "TimeMs"
    );
    println!("{}", "-".repeat(108));

    for sym in symbols {
        for tf in timeframes {
            let bars = load_bars(&conn, sym, tf, 6000);
            if bars.len() < cfg.horizon + 60 {
                println!("{:<8} {:<4} {:>6} (insufficient)", sym, tf, bars.len());
                continue;
            }
            let t0 = Instant::now();
            let res = run_forecast(&bars, &cfg);
            let elapsed_ms = t0.elapsed().as_secs_f64() * 1000.0;
            let m = &res.metrics;

            assert!(m.brier_score.is_finite(), "non-finite brier for {sym} {tf}");
            assert!(
                m.pinball_loss_mean.is_finite(),
                "non-finite pinball for {sym} {tf}"
            );

            println!(
                "{:<8} {:<4} {:>6} {:>6.2}% {:>6.2}% {:>6.2}% {:>7.4} {:>7.4} {:>7.4} {:>5.1}% {:>6} {:>6.2} {:>+6.2} {:>7.1}",
                sym,
                tf,
                bars.len(),
                m.base_rate_up * 100.0,
                m.dir_accuracy * 100.0,
                m.baseline_momentum_accuracy * 100.0,
                m.brier_score,
                m.pinball_loss_mean,
                m.baseline_rw_pinball_loss,
                m.traj_p50_hit_rate * 100.0,
                m.signal_count,
                m.profit_factor,
                m.turning_point_expectancy_r,
                elapsed_ms
            );
        }
    }
}
