//! Lightweight structured observability logger for `charterm_server` (zero extra deps).
//! Controlled via:
//! - `CHARTERM_LOG=off|error|warn|info|debug` (default: `info`)
//! - `CHARTERM_LOG_FORMAT=pretty|json` (default: `pretty`; `CHARTERM_ACCESS_LOG=1` also forces HTTP JSON if format unset)
//! - `NO_COLOR=1` disables ANSI colors in pretty mode.

use serde_json::{json, Value};
use std::io::IsTerminal;
use std::sync::OnceLock;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum LogLevel {
    Off = 0,
    Error = 1,
    Warn = 2,
    Info = 3,
    Debug = 4,
}

impl LogLevel {
    pub fn from_env_val(raw: Option<&str>) -> Self {
        match raw.map(str::trim).map(str::to_ascii_lowercase).as_deref() {
            Some("off") | Some("none") | Some("0") => Self::Off,
            Some("error") | Some("err") => Self::Error,
            Some("warn") | Some("warning") => Self::Warn,
            Some("debug") | Some("trace") => Self::Debug,
            Some("info") | Some("quiet") | _ => Self::Info,
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Self::Off => "OFF",
            Self::Error => "ERROR",
            Self::Warn => "WARN",
            Self::Info => "INFO",
            Self::Debug => "DEBUG",
        }
    }

    pub fn json_label(self) -> &'static str {
        match self {
            Self::Off => "off",
            Self::Error => "error",
            Self::Warn => "warn",
            Self::Info => "info",
            Self::Debug => "debug",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LogFormat {
    Pretty,
    Json,
}

struct LoggerConfig {
    level: LogLevel,
    format: LogFormat,
    color: bool,
}

fn config() -> &'static LoggerConfig {
    static CFG: OnceLock<LoggerConfig> = OnceLock::new();
    CFG.get_or_init(|| {
        let level = LogLevel::from_env_val(std::env::var("CHARTERM_LOG").ok().as_deref());
        let format = match std::env::var("CHARTERM_LOG_FORMAT")
            .ok()
            .map(|s| s.trim().to_ascii_lowercase())
            .as_deref()
        {
            Some("json") => LogFormat::Json,
            Some("pretty") | Some("text") => LogFormat::Pretty,
            _ => {
                if std::env::var("CHARTERM_ACCESS_LOG")
                    .ok()
                    .is_some_and(|v| v.trim() == "1")
                {
                    LogFormat::Json
                } else {
                    LogFormat::Pretty
                }
            }
        };
        let no_color = std::env::var_os("NO_COLOR").is_some();
        let color = format == LogFormat::Pretty && !no_color && std::io::stdout().is_terminal();
        LoggerConfig {
            level,
            format,
            color,
        }
    })
}

pub fn active_level() -> LogLevel {
    config().level
}

pub fn active_format_name() -> &'static str {
    match config().format {
        LogFormat::Pretty => "pretty",
        LogFormat::Json => "json",
    }
}

pub fn format_duration_ms(ms: u64) -> String {
    if ms < 1_000 {
        format!("{ms}ms")
    } else {
        format!("{:.2}s", (ms as f64) / 1000.0)
    }
}

pub fn should_log_http(path: &str, status: u16, level: LogLevel) -> bool {
    if level == LogLevel::Off {
        return false;
    }
    if status >= 400 {
        return true;
    }
    if level >= LogLevel::Debug {
        return true;
    }
    if level < LogLevel::Info {
        return false;
    }
    if path == "/healthz"
        || path == "/readyz"
        || path == "/metrics"
        || path == "/favicon.ico"
        || path.starts_with("/assets/")
        || path.starts_with("/sounds/")
    {
        return false;
    }
    let lower = path.to_ascii_lowercase();
    for ext in [
        ".js", ".css", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico", ".woff", ".woff2",
        ".ttf", ".map", ".webmanifest",
    ] {
        if lower.ends_with(ext) {
            return false;
        }
    }
    true
}

/// Keeps only compact, non-sensitive query params for readable request logs.
pub fn compact_query(query: Option<&str>) -> String {
    let Some(q) = query.filter(|s| !s.is_empty()) else {
        return String::new();
    };
    let mut kept = Vec::new();
    for pair in q.split('&') {
        let Some((k, v)) = pair.split_once('=') else {
            continue;
        };
        let kl = k.to_ascii_lowercase();
        if matches!(
            kl.as_str(),
            "symbol" | "symbols" | "tf" | "timeframe" | "tab" | "mode" | "scope" | "period" | "limit" | "action" | "source"
        ) {
            let val: String = v.chars().take(28).collect();
            kept.push(format!("{k}={val}"));
        }
        if kept.len() >= 4 {
            break;
        }
    }
    if kept.is_empty() {
        String::new()
    } else {
        format!("?{}", kept.join("&"))
    }
}

/// Formats a compact, secret-safe preview of tool call arguments for server logs.
pub fn summarize_tool_args(args: &Value) -> String {
    let Some(obj) = args.as_object() else {
        return String::new();
    };
    let mut parts = Vec::new();
    for key in [
        "symbol",
        "symbols",
        "timeframe",
        "mode",
        "intent",
        "action",
        "period",
        "scope",
        "source",
        "partition",
        "category",
        "minConfluence",
        "entryPrice",
        "slPrice",
        "direction",
    ] {
        let Some(val) = obj.get(key) else {
            continue;
        };
        let formatted = match val {
            Value::String(s) => {
                let t: String = s.chars().take(24).collect();
                t
            }
            Value::Number(n) => n.to_string(),
            Value::Bool(b) => b.to_string(),
            Value::Array(arr) => {
                let items: Vec<String> = arr
                    .iter()
                    .take(4)
                    .map(|v| v.as_str().map(str::to_string).unwrap_or_else(|| v.to_string()))
                    .collect();
                let suffix = if arr.len() > 4 { ",..." } else { "" };
                format!("[{}{suffix}]", items.join(","))
            }
            _ => continue,
        };
        parts.push(format!("{key}={formatted}"));
        if parts.len() >= 5 {
            break;
        }
    }
    if let Some(targets) = obj.get("targets").and_then(Value::as_array) {
        parts.push(format!("targets={}", targets.len()));
    }
    if let Some(scenarios) = obj.get("scenarios").and_then(Value::as_array) {
        parts.push(format!("scenarios={}", scenarios.len()));
    }
    parts.join(" ")
}

fn emit_line(level: LogLevel, scope: &str, msg: &str, fields: Option<Value>) {
    let cfg = config();
    if cfg.level == LogLevel::Off || level > cfg.level {
        return;
    }

    match cfg.format {
        LogFormat::Json => {
            let mut obj = serde_json::Map::new();
            obj.insert(
                "ts".into(),
                json!(chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true)),
            );
            obj.insert("level".into(), json!(level.json_label()));
            obj.insert("scope".into(), json!(scope));
            obj.insert("msg".into(), json!(msg));
            if let Some(Value::Object(extra)) = fields {
                for (k, v) in extra {
                    obj.insert(k, v);
                }
            }
            let line = Value::Object(obj).to_string();
            if level <= LogLevel::Warn {
                eprintln!("{line}");
            } else {
                println!("{line}");
            }
        }
        LogFormat::Pretty => {
            let ts = chrono::Local::now().format("%H:%M:%S%.3f");
            let tag = format!("[{scope}]");
            let line = if cfg.color {
                let (lvl_color, scope_color) = match level {
                    LogLevel::Error => ("\x1b[31m", "\x1b[35m"),
                    LogLevel::Warn => ("\x1b[33m", "\x1b[33m"),
                    LogLevel::Debug => ("\x1b[90m", "\x1b[90m"),
                    _ => ("\x1b[32m", scope_ansi(scope)),
                };
                format!(
                    "\x1b[90m{ts}\x1b[0m {lvl_color}{:<5}\x1b[0m {scope_color}{tag:<11}\x1b[0m {msg}",
                    level.label()
                )
            } else {
                format!("{ts} {:<5} {tag:<11} {msg}", level.label())
            };
            if level <= LogLevel::Warn {
                eprintln!("{line}");
            } else {
                println!("{line}");
            }
        }
    }
}

fn scope_ansi(scope: &str) -> &'static str {
    match scope {
        "boot" => "\x1b[36m",
        "http" => "\x1b[34m",
        "chat" => "\x1b[36m",
        "tool" => "\x1b[96m",
        "decision" => "\x1b[35m",
        "interpret" => "\x1b[94m",
        _ => "\x1b[37m",
    }
}

pub fn log_event(level: LogLevel, scope: &str, msg: impl AsRef<str>, fields: Value) {
    emit_line(level, scope, msg.as_ref(), Some(fields));
}

pub fn info(scope: &str, msg: impl AsRef<str>) {
    emit_line(LogLevel::Info, scope, msg.as_ref(), None);
}

pub fn warn(scope: &str, msg: impl AsRef<str>) {
    emit_line(LogLevel::Warn, scope, msg.as_ref(), None);
}

pub fn error(scope: &str, msg: impl AsRef<str>) {
    emit_line(LogLevel::Error, scope, msg.as_ref(), None);
}

pub fn debug(scope: &str, msg: impl AsRef<str>) {
    emit_line(LogLevel::Debug, scope, msg.as_ref(), None);
}

pub fn log_http_request(
    req_id: &str,
    method: &str,
    path: &str,
    query: Option<&str>,
    status: u16,
    duration_ms: u64,
) {
    let cfg = config();
    if !should_log_http(path, status, cfg.level) {
        return;
    }
    let level = if status >= 500 {
        LogLevel::Error
    } else if status >= 400 || duration_ms >= 1_500 {
        LogLevel::Warn
    } else {
        LogLevel::Info
    };
    let q = compact_query(query);
    let dur = format_duration_ms(duration_ms);
    let msg = if cfg.color {
        let sc = if status >= 500 {
            "\x1b[31m"
        } else if status >= 400 {
            "\x1b[33m"
        } else if status >= 300 {
            "\x1b[36m"
        } else {
            "\x1b[32m"
        };
        let dc = if duration_ms >= 1_000 { "\x1b[33m" } else { "\x1b[90m" };
        format!("{method:<4} {path}{q} {sc}{status}\x1b[0m {dc}{dur}\x1b[0m \x1b[90m#{req_id}\x1b[0m")
    } else {
        format!("{method:<4} {path}{q} {status} {dur} #{req_id}")
    };

    emit_line(
        level,
        "http",
        &msg,
        Some(json!({
            "requestId": req_id,
            "method": method,
            "path": path,
            "status": status,
            "durationMs": duration_ms,
        })),
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_log_levels_and_filters_static_paths() {
        assert_eq!(LogLevel::from_env_val(None), LogLevel::Info);
        assert_eq!(LogLevel::from_env_val(Some("debug")), LogLevel::Debug);
        assert_eq!(LogLevel::from_env_val(Some("warn")), LogLevel::Warn);
        assert_eq!(LogLevel::from_env_val(Some("off")), LogLevel::Off);

        assert!(!should_log_http("/healthz", 200, LogLevel::Info));
        assert!(should_log_http("/healthz", 500, LogLevel::Info));
        assert!(!should_log_http("/assets/app.js", 200, LogLevel::Info));
        assert!(should_log_http("/assets/app.js", 200, LogLevel::Debug));
        assert!(should_log_http("/api/chat", 200, LogLevel::Info));
        assert!(!should_log_http("/api/chat", 200, LogLevel::Warn));
        assert!(should_log_http("/api/chat", 404, LogLevel::Warn));
    }

    #[test]
    fn compacts_query_and_summarizes_tool_args_safely() {
        assert_eq!(
            compact_query(Some("symbol=XAUUSD&apiKey=secret123&timeframe=h1&extra=foo")),
            "?symbol=XAUUSD&timeframe=h1"
        );
        let summary = summarize_tool_args(&json!({
            "symbol": "XAUUSD",
            "mode": "full",
            "apiKey": "must-not-appear",
            "scenarios": [{}, {}]
        }));
        assert!(summary.contains("symbol=XAUUSD"));
        assert!(summary.contains("mode=full"));
        assert!(summary.contains("scenarios=2"));
        assert!(!summary.contains("must-not-appear"));
        assert_eq!(format_duration_ms(42), "42ms");
        assert_eq!(format_duration_ms(1842), "1.84s");
    }
}
