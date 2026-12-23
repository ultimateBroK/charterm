use charterm_core::price_action::{
    run_strategy_validation, PaBar, StrategyValidationReport, ValidationConfig,
};
use charterm_server::db::candle_db::{CandleBar, CandleDb, HistoricalCandleSource, QueryCandlesFilter};
use charterm_server::market::pa_config::{build_pa_config, default_htf_for};
use charterm_server::market::schedule::{normalize_timeframe, timeframe_ms};
use charterm_server::market::instruments::resolve_symbol;
use charterm_core::price_action::ExecModel;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

#[derive(Debug, Clone, PartialEq, Eq)]
enum OutputFormat {
    Json,
    Md,
}

#[derive(Debug, Clone)]
struct CliArgs {
    db: PathBuf,
    symbol: String,
    tf: String,
    htf: Option<String>,
    source: HistoricalCandleSource,
    limit: usize,
    spread: Option<f64>,
    commission: f64,
    swap: f64,
    slippage: Option<f64>,
    train_bars: usize,
    test_bars: usize,
    step_bars: usize,
    format: OutputFormat,
}

fn usage() -> &'static str {
    "Usage: validate_strategies --source <gate|propr|mt5> [options]\n\
     Options:\n\
       --db <path>          SQLite file or directory (default: data/market-history.sqlite)\n\
       --symbol <symbol>    Symbol (default: XAUUSD)\n\
       --tf <timeframe>     LTF timeframe (default: m5)\n\
       --htf <timeframe>    HTF timeframe (default: auto for --tf; 'none' disables)\n\
       --source <src>       REQUIRED single source: gate | propr | mt5 (rejects 'all')\n\
       --limit <n>          Max LTF bars to load, 0=all (default: 2000)\n\
       --spread <pts>       Override spread points\n\
       --commission <usd>   Round-trip commission USD per lot (default: 0.0)\n\
       --swap <usd>         Swap cost USD per lot per bar held (default: 0.0)\n\
       --slippage <pts>     Override slippage points\n\
       --train-bars <n>     Train window bars (default: 200)\n\
       --test-bars <n>      Test window bars (default: 100)\n\
       --step-bars <n>      Walk-forward step bars (default: 100)\n\
       --format <json|md>   Output format (default: json)\n\
       -h, --help           Show this help message"
}

fn parse_f64_flag(flag: &str, raw: &str) -> Result<f64, String> {
    let v: f64 = raw
        .trim()
        .parse()
        .map_err(|_| format!("Invalid float value for {flag}: '{raw}'"))?;
    if !v.is_finite() || v < 0.0 {
        return Err(format!("{flag} must be a finite non-negative number, got '{raw}'"));
    }
    Ok(v)
}

fn parse_usize_flag(flag: &str, raw: &str) -> Result<usize, String> {
    raw.trim()
        .parse::<usize>()
        .map_err(|_| format!("Invalid integer value for {flag}: '{raw}'"))
}

fn parse_args<I>(args: I) -> Result<Option<CliArgs>, String>
where
    I: IntoIterator<Item = String>,
{
    let mut iter = args.into_iter();
    let mut db = PathBuf::from("data/market-history.sqlite");
    let mut symbol = "XAUUSD".to_string();
    let mut tf = "m5".to_string();
    let mut htf_override: Option<String> = None;
    let mut source_raw: Option<String> = None;
    let mut limit = 2000usize;
    let mut spread = None;
    let mut commission = 0.0;
    let mut swap = 0.0;
    let mut slippage = None;
    let mut train_bars = 200usize;
    let mut test_bars = 100usize;
    let mut step_bars = 100usize;
    let mut format = OutputFormat::Json;

    while let Some(arg) = iter.next() {
        let (flag, inline_val) = match arg.split_once('=') {
            Some((k, v)) if k.starts_with("--") => (k, Some(v.to_string())),
            _ => (arg.as_str(), None),
        };
        let mut take_val = |name: &str| -> Result<String, String> {
            match inline_val.clone() {
                Some(v) => Ok(v),
                None => iter
                    .next()
                    .ok_or_else(|| format!("Missing value for {name}")),
            }
        };

        match flag {
            "-h" | "--help" => return Ok(None),
            "--db" => db = PathBuf::from(take_val("--db")?),
            "--symbol" => symbol = take_val("--symbol")?,
            "--tf" => tf = take_val("--tf")?,
            "--htf" => htf_override = Some(take_val("--htf")?),
            "--source" => source_raw = Some(take_val("--source")?),
            "--limit" => limit = parse_usize_flag("--limit", &take_val("--limit")?)?,
            "--spread" => spread = Some(parse_f64_flag("--spread", &take_val("--spread")?)?),
            "--commission" => {
                commission = parse_f64_flag("--commission", &take_val("--commission")?)?
            }
            "--swap" => swap = parse_f64_flag("--swap", &take_val("--swap")?)?,
            "--slippage" => {
                slippage = Some(parse_f64_flag("--slippage", &take_val("--slippage")?)?)
            }
            "--train-bars" => {
                train_bars = parse_usize_flag("--train-bars", &take_val("--train-bars")?)?
            }
            "--test-bars" => {
                test_bars = parse_usize_flag("--test-bars", &take_val("--test-bars")?)?
            }
            "--step-bars" => {
                step_bars = parse_usize_flag("--step-bars", &take_val("--step-bars")?)?
            }
            "--format" => {
                let raw = take_val("--format")?.trim().to_ascii_lowercase();
                format = match raw.as_str() {
                    "json" => OutputFormat::Json,
                    "md" | "markdown" => OutputFormat::Md,
                    _ => return Err(format!("Invalid --format '{raw}'; expected 'json' or 'md'")),
                };
            }
            other => return Err(format!("Unknown argument: '{other}'")),
        }
    }

    let raw_src = source_raw
        .ok_or_else(|| "--source is required (expected one of: gate, propr, mt5)".to_string())?;
    let trimmed_src = raw_src.trim().to_ascii_lowercase();
    if trimmed_src.is_empty() || trimmed_src == "all" {
        return Err(
            "--source must be a single feed (gate, propr, or mt5); 'all' and empty values are rejected"
                .to_string(),
        );
    }
    let source = HistoricalCandleSource::parse_strict(&trimmed_src).ok_or_else(|| {
        format!(
            "Invalid --source '{raw_src}'; expected a single source: gate, propr, or mt5"
        )
    })?;

    if train_bars == 0 || test_bars == 0 || step_bars == 0 {
        return Err("--train-bars, --test-bars, and --step-bars must be > 0".to_string());
    }

    let canon_symbol = resolve_symbol(&symbol)
        .ok_or_else(|| format!("Invalid --symbol '{symbol}'"))?;
    let canon_tf = normalize_timeframe(&tf);
    let htf = match htf_override {
        Some(raw) => {
            let clean = raw.trim().to_ascii_lowercase();
            if clean.is_empty() || clean == "none" || clean == "off" {
                None
            } else {
                Some(normalize_timeframe(&clean))
            }
        }
        None => default_htf_for(&canon_tf).map(str::to_string),
    };

    Ok(Some(CliArgs {
        db,
        symbol: canon_symbol,
        tf: canon_tf,
        htf,
        source,
        limit,
        spread,
        commission,
        swap,
        slippage,
        train_bars,
        test_bars,
        step_bars,
        format,
    }))
}

fn open_candle_db(path: &Path) -> Result<CandleDb, String> {
    if !path.exists() {
        return Err(format!("Database path does not exist: {}", path.display()));
    }
    if path.is_dir() {
        CandleDb::open(path)
    } else {
        CandleDb::open_path(path)
    }
}

fn to_pa_bars(bars: &[CandleBar]) -> Vec<PaBar> {
    bars.iter()
        .map(|b| PaBar {
            ts_ms: b.timestamp as f64,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: b.volume,
        })
        .collect()
}

fn load_and_validate(
    db: &CandleDb,
    args: &CliArgs,
    now_ms: i64,
) -> Result<StrategyValidationReport, String> {
    let min_bars = args.train_bars.saturating_add(args.test_bars);
    let ltf_res = db.query_candles_strict_source(
        &QueryCandlesFilter {
            symbol: &args.symbol,
            timeframe: &args.tf,
            from_ts: None,
            to_ts: None,
            before_ts: None,
            limit: (args.limit > 0).then_some(args.limit),
            now_ms,
        },
        args.source,
        min_bars,
    )?;

    let ltf_bars = to_pa_bars(&ltf_res.bars);
    let htf_bars = match (&args.htf, ltf_res.bars.first(), ltf_res.bars.last()) {
        (Some(htf_tf), Some(first), Some(last)) => {
            let htf_step = timeframe_ms(htf_tf).max(60_000);
            let lookback_ms = htf_step.saturating_mul(120);
            let htf_res = db.query_candles_strict_source(
                &QueryCandlesFilter {
                    symbol: &args.symbol,
                    timeframe: htf_tf,
                    from_ts: Some(first.timestamp.saturating_sub(lookback_ms)),
                    to_ts: Some(last.timestamp),
                    before_ts: None,
                    limit: None,
                    now_ms,
                },
                args.source,
                0,
            )?;
            to_pa_bars(&htf_res.bars)
        }
        _ => Vec::new(),
    };

    let htf_label = args.htf.as_deref().unwrap_or("");
    let mut bt_cfg = build_pa_config(
        &args.symbol,
        &args.tf,
        if htf_label.is_empty() { &args.tf } else { htf_label },
        10_000.0,
        0.5,
        ExecModel::Confirmation,
        false,
    );
    bt_cfg.max_trades = 0;
    if let Some(sp) = args.spread {
        bt_cfg.spread_points = sp;
    }
    if let Some(sl) = args.slippage {
        bt_cfg.slippage_points = sl;
    }

    let cfg = ValidationConfig {
        source: args.source.as_str().to_string(),
        symbol: args.symbol.clone(),
        timeframe: args.tf.clone(),
        htf_timeframe: htf_label.to_string(),
        train_bars: args.train_bars,
        test_bars: args.test_bars,
        step_bars: args.step_bars,
        min_bars,
        commission_per_lot: args.commission,
        swap_per_bar: args.swap,
        backtest: bt_cfg,
    };

    Ok(run_strategy_validation(&ltf_bars, &htf_bars, &cfg, &[]))
}

fn format_markdown(report: &StrategyValidationReport) -> String {
    let mut out = String::new();
    out.push_str(&format!(
        "# Strategy Validation Report — {} {} ({})\n\n",
        report.symbol, report.timeframe, report.source
    ));
    out.push_str(&format!("- **Status**: `{}`\n", report.status));
    if let Some(ref reason) = report.reason {
        out.push_str(&format!("- **Reason**: {}\n", reason));
    }
    out.push_str(&format!(
        "- **Bars**: {} (required: {}, train: {}, test: {}, step: {})\n",
        report.total_bars,
        report.min_bars_required,
        report.train_bars,
        report.test_bars,
        report.step_bars
    ));
    out.push_str(&format!(
        "- **Costs**: spread={}, slippage={}, commission/lot={}, swap/bar={}\n",
        report.spread_points,
        report.slippage_points,
        report.commission_per_lot,
        report.swap_per_bar
    ));
    out.push_str(&format!(
        "- **Overall OOS**: trades={}, win_rate={:.2}%, E[R] gross={:.3}, E[R] net={:.3}, PF={:.2}, MaxDD=${:.2} ({:.2}%)\n\n",
        report.total_trades,
        report.overall_win_rate,
        report.overall_expectancy_r_gross,
        report.overall_expectancy_r_net,
        report.overall_profit_factor,
        report.overall_max_drawdown_usd,
        report.overall_max_drawdown_pct
    ));

    out.push_str("## Per-Setup Metrics\n\n");
    out.push_str("| Setup | Trades | Win% | E[R] Gross | E[R] Net | PF | MaxDD $ | MaxDD % | Avg MAE R | Avg MFE R |\n");
    out.push_str("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |\n");
    for s in &report.setup_metrics {
        out.push_str(&format!(
            "| `{}` | {} | {:.2} | {:.3} | {:.3} | {:.2} | {:.2} | {:.2} | {:.3} | {:.3} |\n",
            s.setup,
            s.trades,
            s.win_rate,
            s.expectancy_r_gross,
            s.expectancy_r_net,
            s.profit_factor,
            s.max_drawdown_usd,
            s.max_drawdown_pct,
            s.avg_mae_r,
            s.avg_mfe_r
        ));
    }

    out.push_str("\n## Session Breakdown (UTC)\n\n");
    out.push_str("| Session | Trades | Win% | E[R] Gross | E[R] Net | PF |\n");
    out.push_str("| --- | ---: | ---: | ---: | ---: | ---: |\n");
    for r in &report.session_breakdown {
        out.push_str(&format!(
            "| `{}` | {} | {:.2} | {:.3} | {:.3} | {:.2} |\n",
            r.session, r.trades, r.win_rate, r.expectancy_r_gross, r.expectancy_r_net, r.profit_factor
        ));
    }

    if !report.windows.is_empty() {
        out.push_str("\n## Walk-Forward Windows\n\n");
        out.push_str("| # | Train | Test | OOS Trades | Win% | E[R] Gross | E[R] Net | PF | MaxDD % |\n");
        out.push_str("| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |\n");
        for w in &report.windows {
            out.push_str(&format!(
                "| {} | {}..{} | {}..{} | {} | {:.2} | {:.3} | {:.3} | {:.2} | {:.2} |\n",
                w.window_index,
                w.train_start,
                w.train_end,
                w.test_start,
                w.test_end,
                w.trades,
                w.win_rate,
                w.expectancy_r_gross,
                w.expectancy_r_net,
                w.profit_factor,
                w.max_drawdown_pct
            ));
        }
    }

    out
}

fn main() -> ExitCode {
    let args = match parse_args(std::env::args().skip(1)) {
        Ok(Some(a)) => a,
        Ok(None) => {
            println!("{}", usage());
            return ExitCode::SUCCESS;
        }
        Err(err) => {
            eprintln!("Error: {err}\n\n{}", usage());
            return ExitCode::from(2);
        }
    };

    let db = match open_candle_db(&args.db) {
        Ok(db) => db,
        Err(err) => {
            eprintln!("Error: {err}");
            return ExitCode::from(1);
        }
    };

    let now_ms = chrono::Utc::now().timestamp_millis();
    let report = match load_and_validate(&db, &args, now_ms) {
        Ok(r) => r,
        Err(err) => {
            eprintln!("Error: {err}");
            return ExitCode::from(1);
        }
    };

    match args.format {
        OutputFormat::Json => match serde_json::to_string_pretty(&report) {
            Ok(json) => println!("{json}"),
            Err(err) => {
                eprintln!("Error serializing JSON report: {err}");
                return ExitCode::from(1);
            }
        },
        OutputFormat::Md => print!("{}", format_markdown(&report)),
    }

    ExitCode::SUCCESS
}

#[cfg(test)]
mod tests {
    use super::*;

    fn vec_args(items: &[&str]) -> Vec<String> {
        items.iter().map(|s| (*s).to_string()).collect()
    }

    #[test]
    fn cli_rejects_missing_all_and_unknown_source() {
        assert!(parse_args(vec_args(&["--symbol", "XAUUSD"])).is_err());
        assert!(parse_args(vec_args(&["--source", "all"])).is_err());
        assert!(parse_args(vec_args(&["--source", ""])).is_err());
        assert!(parse_args(vec_args(&["--source", "unknown"])).is_err());

        let parsed = parse_args(vec_args(&[
            "--source",
            "propr",
            "--symbol",
            "XAUUSD",
            "--tf",
            "m5",
            "--format",
            "md",
            "--commission",
            "7.0",
            "--swap",
            "1.5",
        ]))
        .unwrap()
        .unwrap();
        assert_eq!(parsed.source, HistoricalCandleSource::Propr);
        assert_eq!(parsed.format, OutputFormat::Md);
        assert!((parsed.commission - 7.0).abs() < 1e-9);
        assert!((parsed.swap - 1.5).abs() < 1e-9);
    }

    #[test]
    fn strict_source_loader_never_mixes_divergent_dual_source_candles() {
        let db = CandleDb::open_in_memory().unwrap();
        // Monday 2026-12-14 00:00Z — TradFi open for all bars in this synthetic 350-bar m5 sequence
        // Actually use crypto BTCUSD so 24/7 schedule never drops any bar for either source.
        let base_ts = 1_797_249_600_000_i64;
        let gate_bars: Vec<CandleBar> = (0..320)
            .map(|i| {
                let wave = (i as f64 * 0.23).sin() * 200.0;
                let close = 90_000.0 + wave;
                CandleBar {
                    timestamp: base_ts + i * 300_000,
                    open: close - 20.0,
                    high: close + 60.0,
                    low: close - 60.0,
                    close,
                    volume: 111.0,
                }
            })
            .collect();
        let propr_bars: Vec<CandleBar> = (0..40)
            .map(|i| {
                let close = 95_000.0 + (i as f64) * 50.0;
                CandleBar {
                    timestamp: base_ts + i * 300_000,
                    open: close - 10.0,
                    high: close + 30.0,
                    low: close - 30.0,
                    close,
                    volume: 999.0,
                }
            })
            .collect();
        let now_ms = base_ts + 400 * 300_000;
        assert_eq!(
            db.save_candles_batch_for_source("BTCUSD", "m5", "gate", &gate_bars, now_ms)
                .unwrap(),
            320
        );
        assert_eq!(
            db.save_candles_batch_for_source("BTCUSD", "m5", "propr", &propr_bars, now_ms)
                .unwrap(),
            40
        );

        let gate_args = parse_args(vec_args(&[
            "--source", "gate", "--symbol", "BTCUSD", "--tf", "m5", "--htf", "none",
            "--train-bars", "200", "--test-bars", "100", "--step-bars", "100",
        ]))
        .unwrap()
        .unwrap();
        let gate_report = load_and_validate(&db, &gate_args, now_ms).unwrap();
        assert_eq!(gate_report.source, "gate");
        assert_eq!(gate_report.status, "OK");
        assert_eq!(gate_report.total_bars, 320);

        let propr_args = parse_args(vec_args(&[
            "--source", "propr", "--symbol", "BTCUSD", "--tf", "m5", "--htf", "none",
            "--train-bars", "200", "--test-bars", "100", "--step-bars", "100",
        ]))
        .unwrap()
        .unwrap();
        let propr_report = load_and_validate(&db, &propr_args, now_ms).unwrap();
        assert_eq!(propr_report.source, "propr");
        assert_eq!(propr_report.status, "INSUFFICIENT_DATA");
        assert_eq!(propr_report.total_bars, 40);
        assert!(propr_report.windows.is_empty());

        let md = format_markdown(&propr_report);
        assert!(md.contains("INSUFFICIENT_DATA"));
        assert!(md.contains("propr"));
    }
}
